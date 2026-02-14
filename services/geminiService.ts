
import { GoogleGenAI, Type } from "@google/genai";

// Always use process.env.API_KEY
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });

export interface ExtractedTransaction {
    date: string;
    description: string;
    debit: number | null;
    credit: number | null;
    fileName: string;
    pageNumber: number;
}

const transactionSchema = {
    type: Type.ARRAY,
    items: {
        type: Type.OBJECT,
        properties: {
            date: {
                type: Type.STRING,
                description: "Transaction date, formatted as YYYY-MM-DD or MM/DD/YYYY.",
            },
            description: {
                type: Type.STRING,
                description: "A concise description of the transaction.",
            },
            debit: {
                type: Type.NUMBER,
                description: "The amount debited (money withdrawn). Should be a positive number. If this is a credit transaction, this field must be null.",
            },
            credit: {
                type: Type.NUMBER,
                description: "The amount credited (money deposited). Should be a positive number. If this is a debit transaction, this field must be null.",
            },
            fileName: {
                type: Type.STRING,
                description: "The name of the source file from which this transaction was extracted.",
            },
            pageNumber: {
                type: Type.NUMBER,
                description: "The page number within the source file where this transaction was found.",
            },
        },
        required: ["date", "description", "fileName", "pageNumber"],
    },
};

export interface ExtractionInput {
    text?: string;
    images?: { data: string; mimeType: string; fileName: string; pageNumber: number }[];
}

export async function extractTransactionsFromText(text: string): Promise<ExtractedTransaction[]> {
    // Legacy support wrapper
    return extractTransactionsMultimodal({ text });
}

export async function extractTransactionsMultimodal(input: ExtractionInput): Promise<ExtractedTransaction[]> {
    const parts: any[] = [];
    
    let contextDescription = "You are an expert financial data extraction tool. Analyze the provided bank statement data (which may include text, images of pages, or photos) and extract EVERY transaction.";
    
    if (input.text) {
        parts.push({ text: `EXTRACTED TEXT CONTENT:\n${input.text}` });
    }
    
    if (input.images && input.images.length > 0) {
        contextDescription += " You are provided with images of the statement pages. Use your vision capabilities to accurately identify tables, dates, descriptions, and amounts, especially in scanned or photographed documents where text extraction might be messy.";
        input.images.forEach((img, idx) => {
            parts.push({
                inlineData: {
                    data: img.data,
                    mimeType: img.mimeType
                }
            });
            parts.push({ text: `Above image is from File: ${img.fileName}, Page: ${img.pageNumber}` });
        });
    }

    const prompt = `
        ${contextDescription}

        **CRITICAL INSTRUCTIONS:**
        1. **Vision-First Parsing:** If images are provided, rely on them heavily to verify amounts and descriptions. Identify rows and columns accurately even if the scan is skewed or has artifacts.
        2. **Comprehensive Search:** Extract EVERY transaction from EVERY page. Do not skip summary pages or headers.
        3. **Deep Thinking:** Use your reasoning to handle split transactions across pages, confusing layouts, or multiple transactions on one line.
        4. **Data Integrity:** Debits and credits must be positive numbers. If a transaction has "CR" or is in a "Deposits" column, it is a credit.
        5. **Output Structure:** Return a JSON array of objects following the schema.

        ${input.text ? "Text structure includes markers like '--- NEW STATEMENT: [filename] ---' and '--- PAGE BREAK ---' to help you attribute sources." : ""}
    `;

    parts.push({ text: prompt });

    try {
        const response = await ai.models.generateContent({
            model: "gemini-3-pro-preview",
            contents: { parts },
            config: {
                responseMimeType: "application/json",
                responseSchema: transactionSchema,
                thinkingConfig: {
                    thinkingBudget: 32768
                }
            },
        });

        const jsonString = response.text.trim();
        const result = JSON.parse(jsonString);

        if (!Array.isArray(result)) {
            throw new Error("AI response was not a JSON array.");
        }
        
        return result.filter(item => 
            typeof item === 'object' &&
            item !== null &&
            'date' in item &&
            'description' in item
        );

    } catch (error) {
        console.error("Error calling Gemini Pro Vision:", error);
        throw new Error("The AI model could not process the statement. The image quality might be too low or the format too complex.");
    }
}

export async function identifyCommonPatterns(descriptions: string[]): Promise<string[]> {
    if (descriptions.length < 3) return [];
    
    const prompt = `
        Analyze these transaction descriptions and return a JSON array of 3-5 unique recurring patterns or categories found (e.g., "ATM Withdrawal", "Supermarket").
        ---
        ${descriptions.slice(0, 50).join('\n')}
        ---
    `;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-3-pro-preview",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                },
                thinkingConfig: { thinkingBudget: 0 } // No thinking needed for simple patterns
            },
        });
        return JSON.parse(response.text.trim());
    } catch {
        return [];
    }
}

export async function suggestCategory(description: string, categories: string[]): Promise<string | null> {
    const prompt = `Categorize: "${description}". Choose from: ${categories.join(', ')}. Return JSON: {"category": "..."}`;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-3-pro-preview",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: { category: { type: Type.STRING } },
                    required: ["category"]
                },
                thinkingConfig: { thinkingBudget: 0 }
            },
        });
        const res = JSON.parse(response.text.trim());
        return categories.includes(res.category) ? res.category : null;
    } catch {
        return null;
    }
}

export async function bulkSuggestCategories(transactions: {id: number, description: string}[], categories: string[]): Promise<{id: number, category: string}[]> {
    if (transactions.length === 0) return [];
    
    // Batch to avoid prompt limits if there are huge numbers, but Gemini 3 Pro has a large context
    const prompt = `
        Categorize the following bank transactions based on their descriptions. 
        Available categories: ${categories.join(', ')}.
        
        Return a JSON array of objects, each containing the original "id" and the assigned "category".
        Match descriptions to the most likely category from the provided list.
        
        Transactions to categorize:
        ${transactions.map(t => `ID: ${t.id} - DESC: ${t.description}`).join('\n')}
    `;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-3-pro-preview",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            id: { type: Type.NUMBER },
                            category: { type: Type.STRING }
                        },
                        required: ["id", "category"]
                    }
                },
                thinkingConfig: { thinkingBudget: 0 }
            },
        });
        const result = JSON.parse(response.text.trim());
        return result.filter((item: any) => categories.includes(item.category));
    } catch (error) {
        console.error("Bulk categorization failed:", error);
        return [];
    }
}
