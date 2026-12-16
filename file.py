
from pathlib import Path

# Project root
ROOT = Path(r"C:\Users\pch37\Documents\Documind")

# Directories and files to ignore
IGNORE_DIRS = {
    ".git",
    ".venv",
    "venv",
    "__pycache__",
    ".idea",
    ".vscode",
    ".pytest_cache",
    ".ipynb_checkpoints",
    "node_modules",
    "Data",
    "Models",
}

IGNORE_FILES = {
    ".DS_Store",
    "Thumbs.db",
}

def print_tree(directory, prefix=""):
    items = sorted(
        [
            item for item in directory.iterdir()
            if item.name not in IGNORE_FILES
            and not (
                item.is_dir() and item.name in IGNORE_DIRS
            )
        ],
        key=lambda x: (x.is_file(), x.name.lower())
    )

    for index, item in enumerate(items):
        is_last = index == len(items) - 1

        connector = "└── " if is_last else "├── "
        print(prefix + connector + item.name +
              (" [dir]" if item.is_dir() else ""))

        if item.is_dir():
            extension = "    " if is_last else "│   "
            print_tree(item, prefix + extension)


if __name__ == "__main__":
    print(f"{ROOT.name}/")
    print_tree(ROOT)
