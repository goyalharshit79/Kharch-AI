# Self-hosted model for parsing and categorisation: is it worth it?

2026-11-17. Model names are from what I know as of mid-2026. Check Hugging Face for newer releases of the same families before choosing. Throughput figures are estimates; I haven't benchmarked on our data yet.

## TL;DR

- **Categorisation: yes, self-host, and use a classifier, not an LLM.** A small sentence-embedding model plus a classifier trained on our own merchant→category history. It runs in milliseconds on CPU, costs nothing, and the same model can ship inside the mobile app.
- **Extraction (amount, merchant, date…): not yet.** Rules now handle most bank alerts. On the leftovers, Gemini 2.5 Flash-Lite costs about **$0.03 per 1,000 emails**. A self-hosted LLM on Cloud Run CPU would cost *more* per email at our volume. Self-hosting extraction pays off for privacy ("no AI vendor ever sees your bank messages") or vendor independence, not for cost. Start collecting a training set now so we can switch quickly later.
- If we do self-host extraction: **fine-tune a small model like Qwen3-1.7B** (the backup choice is Gemma 3 1B) with LoRA on our own examples. Force JSON output with grammar-constrained decoding, and run it on a free Oracle ARM VM or a €5-15/month VPS. A GPU is not needed.

## The two jobs are small

| Job | Input | Output | Difficulty |
|---|---|---|---|
| Extraction | One alert, 50-1,500 tokens (SMS or email text) | ~10 fields of JSON | Narrow and repetitive: ~30 banks, each with a handful of templates |
| Categorisation | Merchant name + description | 1 of 19 labels | A lookup problem with a long tail of small shops and person names |

Neither job needs world knowledge or reasoning. They need pattern-following, which small fine-tuned models do very well.

## Options by job

### Categorisation: embedding model + classifier (recommended)

- **Model:** a small multilingual sentence-embedding model, e.g. `multilingual-e5-small` (~118M params) or `bge-small-en-v1.5` (~33M params). It handles Hinglish and transliterated shop names reasonably well.
- **Classifier:** logistic regression or k-nearest-neighbours on top of the embeddings.
- **Training data:** we already have it. Every `transactions` row has merchant → `category_id`, and user corrections are now saved in `merchant_category_rules` (migration 016). That's thousands of labels, free, and specific to India.
- **Runtime:** ~5-20 ms per merchant on one CPU core. Exported to ONNX it's 30-120 MB, so it can also run in the mobile app (onnxruntime-react-native) or inside the existing Cloud Run container. No GPU, no per-call cost.
- **Order of checks:** user rule → keyword rules → classifier (only if confident) → "Other". The LLM never needs to categorise.

### Extraction: a small LLM fine-tuned on our alerts

Candidates (all can be fine-tuned and run fine on CPU when quantised to 4-bit):

| Model | Size | License | Why |
|---|---|---|---|
| **Qwen3-1.7B** (also 0.6B, 4B) | 1.1 GB at Q4 | Apache-2.0 | Best structured-JSON quality at this size; easy LoRA fine-tuning (Unsloth/PEFT) |
| Gemma 3 1B / Gemma 3n E2B | 0.7-1.5 GB | Gemma terms | Built for phones; best choice if we want the same model on-device |
| Llama 3.2 1B / 3B | 0.8-2 GB | Llama licence | Mature tooling; licence fine at our scale |
| Phi-4-mini (3.8B) | 2.3 GB | MIT | Strongest of the group zero-shot, but slower on CPU |
| SmolLM3-3B | 1.9 GB | Apache-2.0 | Fully open training recipe |

How we'd train it:
1. **Dataset:** (alert text → JSON) pairs. Sources:
   - Rule-parser outputs (high precision).
   - Gemini outputs on the leftovers, logged from now on. Raw email text is sensitive: keep it encrypted, store it only with consent, and cap retention.
   - Synthetic variants built from bank templates (`mobile/src/lib/demo.ts` already has some).
   - Target 3-10k examples, plus a **hand-checked test set of ~300 real alerts**.
2. **Fine-tune:** LoRA on Qwen3-1.7B, 1-3 epochs. That's under an hour on a single consumer GPU (laptop A) or a free Colab/Kaggle T4. Laptop B has no GPU, so training can't happen here.
3. **Serve:** llama.cpp `llama-server` with a JSON-schema grammar, so the output is always valid JSON with the right fields.
4. **Pass bar:** amount and debit/credit exactly right on ≥99.5% of the test set, merchant ≥95%, date ≥98%. Anything below the confidence threshold falls back to Gemini.

Alternative to an LLM: a **token-classification model** (DeBERTa-v3-small / IndicBERT) that tags spans like amount, merchant, date and account. It's faster and smaller, but needs span-labelled data. We can generate those labels automatically by finding each JSON value's position in the text.

## Where it would run, and the cost

Volume assumption: 10,000 users × 200 bank emails/month = 2M emails. After rules, about 20% (400K) need a model.

| Where | How it runs | Monthly cost for 400K leftovers | Notes |
|---|---|---|---|
| **Gemini 2.5 Flash-Lite** (current plan) | API, batches of 10 | **~$11** | Cheapest to operate; Google sees the text |
| Gemini Flash-Lite **Batch API** | Overnight batch | ~$6 | 50% off; fine for background sync |
| Cloud Run CPU + llama.cpp, Qwen3-1.7B Q4 | 4 vCPU / 8 GiB, scale to zero, ~3-6 s per email | ~$250 | **More expensive than Gemini.** CPU time is the cost |
| Cloud Run GPU (L4) + vLLM | Scale to zero; cold start 30-60 s+ | ~$20-60 on bursts, ~$500+ if always on | Only makes sense at much higher, steady volume. Price approximate, verify |
| **Oracle Cloud Always Free ARM** (4 cores, 24 GB, Mumbai/Hyderabad region) | llama.cpp, ~10-20 tokens/s | **$0** | ~1 email/s ≈ 2.5M/month capacity. Free-tier VMs can be reclaimed; keep Gemini as fallback |
| Hetzner/other VPS (8 cores) | llama.cpp | ~$10-20 | Predictable; check where the data is stored |
| **On the phone** (mobile app) | Gemma 3 1B / Qwen3-0.6B via llama.rn or MediaPipe, or Gemini Nano via ML Kit on supported phones | $0 | A 0.5-1 GB extra download is too heavy for v1. Gemini Nano needs no download but only works on newer phones |

The rough maths behind the CPU row: 5 s × 4 vCPU × $0.000024 + 5 s × 8 GiB × $0.0000025 ≈ $0.0006 per email, versus ~$0.00003 per email on Flash-Lite.

## Recommendation and order

1. **Now (done this session):** rules first, Flash-Lite for leftovers, merchant rules learned from user edits, no per-transaction AI categorisation.
2. **Next (small, ~1 day):** train the embedding classifier for categories from the existing `transactions` table. Ship it in the server, and later in the mobile app.
3. **Start logging** (consented, encrypted, time-limited) the leftover alerts and Gemini's JSON, to build the fine-tuning set.
4. **Switch extraction to a self-hosted model only when** one of these is true: (a) the monthly Gemini parse bill passes ~$50-100, (b) we want "no third-party AI reads your messages" as a selling point, or (c) Google pricing or limits change. Then fine-tune Qwen3-1.7B, run it on the Oracle free ARM VM (or a VPS) behind the same `parse_email_batch` interface, and keep Gemini as the fallback.

## Can laptop B help?

Yes, for measuring, not production. Laptop B (i5-1240P, 24 GB RAM) can run llama.cpp with Qwen3-1.7B Q4 to measure real speed and accuracy on our sample alerts in under an hour. Training needs a GPU (laptop A or Colab).
