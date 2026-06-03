import { ReportData } from "../schemas/report.schema";

export function generateAnalyticsTikz(data: ReportData): string {
  // We'll generate a simple horizontal bar chart for the question type performance
  // and a line chart for the score over time.
  
  const scores = data.scoreOverTime;
  const lineCoords = scores.map((s, i) => `(${i * 15},${s})`).join(' ');

  const perf = data.questionTypePerformance;
  
  return `
\\begin{minipage}[t]{0.48\\textwidth}
  \\textbf{\\scriptsize SCORE OVER TIME}
  \\begin{center}
    \\begin{tikzpicture}[scale=0.6]
      \\begin{axis}[
        width=5cm, height=4cm,
        ymin=0, ymax=100,
        xmin=0, xmax=60,
        xtick={0,15,30,45,60},
        xticklabels={0m, 15m, 30m, 45m, 60m},
        ytick={0,25,50,75,100},
        axis lines=left,
        enlarge x limits=false,
        grid=major,
        grid style={dashed, gray!30},
        tick label style={font=\\tiny}
      ]
        \\addplot[color=brandGreen, mark=*, thick] coordinates { ${lineCoords} };
      \\end{axis}
    \\end{tikzpicture}
  \\end{center}
\\end{minipage}
\\hfill
\\begin{minipage}[t]{0.48\\textwidth}
  \\textbf{\\scriptsize PERFORMANCE}
  \\begin{center}
    \\begin{tikzpicture}[scale=0.6]
      \\begin{axis}[
        xbar,
        width=5cm, height=4cm,
        xmin=0, xmax=100,
        symbolic y coords={Behavioral, Sys Design, DSA, Coding},
        ytick=data,
        axis lines=left,
        enlarge y limits=0.2,
        nodes near coords,
        nodes near coords align={horizontal},
        tick label style={font=\\tiny},
        bar width=4pt
      ]
        \\addplot[fill=brandGreen, draw=none] coordinates {
          (${perf.behavioral},Behavioral) 
          (${perf.systemDesign},Sys Design) 
          (${perf.dsa},DSA) 
          (${perf.coding},Coding)
        };
      \\end{axis}
    \\end{tikzpicture}
  \\end{center}
\\end{minipage}
  `;
}
