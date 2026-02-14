
// This assumes pdfjsLib is available globally from the script tag in index.html
declare const pdfjsLib: any;

export async function parsePdfText(file: File): Promise<string> {
  const fileReader = new FileReader();

  return new Promise((resolve, reject) => {
    fileReader.onload = async (event) => {
      if (!event.target?.result) {
        return reject(new Error("Failed to read file."));
      }

      try {
        const typedarray = new Uint8Array(event.target.result as ArrayBuffer);
        const pdf = await pdfjsLib.getDocument(typedarray).promise;
        let fullText = '';

        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const textContent = await page.getTextContent();
          const pageText = textContent.items.map((item: any) => item.str).join(' ');
          fullText += pageText;
          if (i < pdf.numPages) {
            fullText += `\n\n--- PAGE BREAK (Page ${i}/${pdf.numPages}) ---\n\n`;
          }
        }
        resolve(fullText);
      } catch (error) {
        reject(new Error("Could not parse PDF file. It might be corrupted or password-protected."));
      }
    };

    fileReader.onerror = () => {
      reject(new Error("Error reading the file."));
    };

    fileReader.readAsArrayBuffer(file);
  });
}

/**
 * Renders PDF pages to base64 images to support vision-based extraction for scanned documents.
 */
export async function pdfToImages(file: File): Promise<{ data: string; mimeType: string; pageNumber: number }[]> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const images: { data: string; mimeType: string; pageNumber: number }[] = [];

  // Limit to first 10 pages for performance/cost, bank statements are rarely longer
  const numPages = Math.min(pdf.numPages, 10);

  for (let i = 1; i <= numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 2.0 }); // Higher scale for better OCR
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    canvas.height = viewport.height;
    canvas.width = viewport.width;

    await page.render({
      canvasContext: context,
      viewport: viewport
    }).promise;

    const base64Data = canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
    images.push({
      data: base64Data,
      mimeType: 'image/jpeg',
      pageNumber: i
    });
  }

  return images;
}
