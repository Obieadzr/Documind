DocuMind
Extractive question answering on document images using LayoutLMv3. Give it a scanned form, table, or report plus a question — it finds the answer span in the OCR text.

Why this exists
Most DocVQA work focuses on text. But a document's layout — where a label sits relative to its value, how a table is structured — carries signal that pure text models miss. This project tests whether a multimodal model that sees both the image and the OCR tokens actually benefits from that spatial information.

What I've done so far
Explored the SP-DocVQA dataset (annotations, question types, document samples)
Processed 12,767 images, cleaned annotations, prepared OCR
Built and trained an initial LayoutLMv3 QA pipeline
Currently digging into prediction errors, overfitting, and OCR/answer alignment
Phases 5 (inference + interactive UI) and 6 (final docs) are still ahead.

Data
Unique document images	12,767
Train / Val / Test questions	39,463 / 5,349 / 5,188
OCR words extracted	2.33M
OCR coverage	100%

Images go onto a 1024×1024 canvas (aspect ratio preserved). Text gets Unicode normalization and whitespace cleanup. That's it — no fancy preprocessing.

Model
LayoutLMv3-base, fine-tuned for extractive QA. It takes three inputs: the document image, the question, and OCR tokens with bounding boxes. Output is start/end token positions in the document text.

PyTorch + Hugging Face Transformers. Standard fine-tuning loop.

Repo layout
Documind/
├── Data/
│   ├── Raw/
│   └── Processed/
│       ├── Images/
│       ├── Annotations/
│       └── OCR/
├── Models/
│   └── layoutlmv3_docvqa/
├── Notebooks/
├── README.md
└── requirements.txt

Setup
git clone https://github.com/Obieadzr/Documind.git
cd Documind
python -m venv .venv