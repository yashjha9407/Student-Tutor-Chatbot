import sys


def extract_with_pypdf(pdf_path):
    from pypdf import PdfReader

    reader = PdfReader(pdf_path)
    pages = []

    for index, page in enumerate(reader.pages, start=1):
        text = page.extract_text() or ""
        if text.strip():
            pages.append(f"Page {index}:\n{text}")

    return "\n\n".join(pages)


def main():
    if len(sys.argv) < 2:
        print("PDF path missing.", file=sys.stderr)
        return 1

    pdf_path = sys.argv[1]

    try:
        text = extract_with_pypdf(pdf_path)
    except Exception as error:
        print(f"Could not read PDF: {error}", file=sys.stderr)
        return 1

    print(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
