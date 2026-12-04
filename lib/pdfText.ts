'use client'

import type { TextItem } from '@/lib/amortization'

/**
 * The text of a PDF with the position of every piece, read in the browser
 * (the file never leaves the device). pdf.js is only loaded when this runs.
 * A PDF without a text layer (a scan, a photo) gives an empty list.
 */
export async function extractPdfText(file: File): Promise<TextItem[]> {
	const pdfjs = await import('pdfjs-dist')

	pdfjs.GlobalWorkerOptions.workerSrc = new URL(
		'pdfjs-dist/build/pdf.worker.min.mjs',
		import.meta.url,
	).toString()

	const task = pdfjs.getDocument({
		data: new Uint8Array(await file.arrayBuffer()),
	})
	const doc = await task.promise

	const items: TextItem[] = []

	try {
		for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
			const page = await doc.getPage(pageNumber)
			const content = await page.getTextContent()

			for (const item of content.items) {
				if (!('str' in item)) continue

				items.push({
					str: item.str,
					x: item.transform[4],
					y: item.transform[5],
					width: item.width,
					page: pageNumber,
				})
			}
		}
	} finally {
		await task.destroy()
	}

	return items
}
