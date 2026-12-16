
from pathlib import Path

from azure.ai.documentintelligence import DocumentIntelligenceClient
from azure.core.credentials import AzureKeyCredential

from Src.utils.azure_config import get_azure_settings


IMAGE_PATH = Path(
    r"Data/Processed/Images/00a3a1de424e.png"
)


def main():
    if not IMAGE_PATH.is_file():
        raise FileNotFoundError(f"Image not found: {IMAGE_PATH.resolve()}")

    endpoint, api_key = get_azure_settings()

    client = DocumentIntelligenceClient(
        endpoint=endpoint,
        credential=AzureKeyCredential(api_key),
    )

    try:
        print("Sending image to Azure OCR...")

        with IMAGE_PATH.open("rb") as image:
            poller = client.begin_analyze_document(
                "prebuilt-read",
                body=image,
            )

        result = poller.result()
        pages = result.pages or []

        total_words = 0

        print("\nAzure OCR request successful.")
        print("Pages:", len(pages))

        for page in pages:
            words = page.words or []
            total_words += len(words)

            print(f"\nPage {page.page_number}")
            print(f"Dimensions: {page.width} x {page.height}")
            print("Words:", len(words))

            for word in words[:15]:
                print(word.content)

        print(f"\nTotal words detected: {total_words}")

        if total_words == 0:
            raise RuntimeError("Azure returned no readable words.")

    finally:
        client.close()


if __name__ == "__main__":
    main()
