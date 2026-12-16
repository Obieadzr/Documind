
import pandas as pd
from pathlib import Path

metadata_path = Path("Data/Processed/preprocessing_metadata.csv")

df = pd.read_csv(metadata_path)

target = "0b8891e6e2e7.png"

print("Metadata columns:")
print(df.columns.tolist())

print("\nMatching processed image:")

matches = df[
    df["processed_image_path"].astype(str).str.contains(
        target, case=False, na=False
    )
]

print(matches.to_string(index=False))
