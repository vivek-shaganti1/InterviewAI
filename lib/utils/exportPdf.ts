export const exportToPDF = async (
    evaluations: any[], 
    filename: string, 
    candidateName: string, 
    sessionId?: string
) => {
    try {
        const response = await fetch('/api/pdf', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                candidateName,
                sessionId,
                evaluations
            })
        });

        if (!response.ok) throw new Error("Server-side PDF generation failed");

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${filename}.pdf`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
    } catch (err) {
        console.warn("PDF compilation failed, falling back to browser print:", err);
        
        try {
            // Fallback 1: Browser Print View
            alert("We couldn't generate the formatted PDF right now. Your report is safe and an alternative print document is being prepared.");
            window.print();
        } catch (printErr) {
            console.error("Print fallback failed, downloading report data:", printErr);
            
            // Fallback 2: Download JSON report
            const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({
                candidateName,
                exportDate: new Date().toISOString(),
                evaluations
            }, null, 2));
            const downloadAnchor = document.createElement('a');
            downloadAnchor.setAttribute("href", dataStr);
            downloadAnchor.setAttribute("download", `${filename}_Report.json`);
            document.body.appendChild(downloadAnchor);
            downloadAnchor.click();
            downloadAnchor.remove();
            
            alert("An alternative JSON data download has been prepared for backup.");
        }
    }
};
