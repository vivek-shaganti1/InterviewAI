import { ReportData } from "../schemas/report.schema";
import { generateLatexString } from "../generators/latex-generator";

export async function compileReportPdf(data: ReportData): Promise<Buffer> {
  const latexStr = generateLatexString(data);
  
  // We use latexonline.cc as a fallback since local xelatex is missing in dev environment
  try {
    console.log("Uploading LaTeX to temporary dpaste...");
    const dpasteData = new URLSearchParams();
    dpasteData.append("content", latexStr);
    dpasteData.append("syntax", "text");
    
    const dpasteResponse = await fetch("http://dpaste.com/api/v2/", {
      method: "POST",
      body: dpasteData
    });
    
    if (!dpasteResponse.ok) {
       throw new Error("Failed to upload latex string to temporary dpaste");
    }
    
    const dpasteUrl = (await dpasteResponse.text()).trim();
    if (!dpasteUrl.startsWith("http")) {
       throw new Error(`dpaste.com returned invalid URL: ${dpasteUrl.substring(0, 50)}...`);
    }
    const rawUrl = `${dpasteUrl}.txt`; // gets the raw content

    console.log(`Compiling PDF via latexonline.cc (GET URL)... [${rawUrl}]`);
    const compileUrl = `https://latexonline.cc/compile?url=${encodeURIComponent(rawUrl)}&command=xelatex`;

    const response = await fetch(compileUrl, {
      method: "GET",
      // Increased timeout to 120s because pgfplots takes ~70s to compile
      signal: AbortSignal.timeout(120000) 
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("LaTeX Compilation Error:", errorText);
      throw new Error(`Compilation failed: ${response.statusText}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  } catch (err) {
    console.error("Failed to compile PDF. Fallback: Returning raw LaTeX.", err);
    // Wrap the error with the raw latex so the router can fallback to .tex download
    const customError = new Error(err instanceof Error ? err.message : String(err));
    (customError as any).rawLatex = latexStr;
    throw customError;
  }
}
