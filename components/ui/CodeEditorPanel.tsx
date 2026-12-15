"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import Editor, { useMonaco } from "@monaco-editor/react";
import { Play, Terminal, AlertTriangle, CheckCircle2, RotateCcw, XCircle } from "lucide-react";
import type { PublicCodingProblem, TestCaseResult } from "@/lib/coding/types";

/** Candidate-safe problem view (no hidden tests). */
export type CodingProblem = PublicCodingProblem;

interface CodeEditorPanelProps {
    onTelemetryUpdate: (data: { pasteCount: number; keystrokes: number }) => void;
    onSubmit: (code: string, language: string) => void;
    /** The interview this editor belongs to; needed to run code. */
    sessionId: string;
    initialCode?: string;
    isEvaluating?: boolean;
    /** Structured coding problem returned by the question generator. */
    problemStatement?: CodingProblem | null;
    /** Fallback prompt text when no structured problem is available. */
    questionText?: string;
}

export interface ExecutionResult {
    stdout: string;
    stderr: string;
    compileError: string;
    exitCode: number;
}

const LANGUAGES = [
    { id: "python", name: "Python", defaultCode: "def solve():\n    # Write your code here\n    pass\n\nif __name__ == '__main__':\n    solve()" },
    { id: "javascript", name: "JavaScript", defaultCode: "function solve() {\n    // Write your code here\n}\n\nsolve();" },
    { id: "java", name: "Java", defaultCode: "public class Main {\n    public static void main(String[] args) {\n        // Write your code here\n    }\n}" },
    { id: "cpp", name: "C++", defaultCode: "#include <iostream>\nusing namespace std;\n\nint main() {\n    // Write your code here\n    return 0;\n}" }
];

interface TestRun {
    tests: TestCaseResult[];
    passed: number;
    total: number;
    compileError: string;
}

const STATUS_LABEL: Record<string, string> = {
    passed: "Passed",
    wrong_answer: "Wrong answer",
    runtime_error: "Runtime error",
    time_limit: "Time limit exceeded",
    compile_error: "Compile error",
    not_run: "Not run",
};

const CodeEditorPanel = React.memo(function CodeEditorPanel({ sessionId, onTelemetryUpdate, onSubmit, initialCode, isEvaluating, problemStatement, questionText }: CodeEditorPanelProps) {
    const starterFor = useCallback((lang: string) => {
        const fromProblem = problemStatement?.starterCode?.[lang as keyof NonNullable<CodingProblem["starterCode"]>];
        return fromProblem || LANGUAGES.find(l => l.id === lang)?.defaultCode || "";
    }, [problemStatement]);

    const [language, setLanguage] = useState(LANGUAGES[0].id);
    const [code, setCode] = useState(initialCode || starterFor(LANGUAGES[0].id));
    const [isRunning, setIsRunning] = useState(false);
    const [output, setOutput] = useState<ExecutionResult | null>(null);
    const [testRun, setTestRun] = useState<TestRun | null>(null);

    // A new problem gets its own starter code (the panel stays mounted across
    // consecutive coding questions).
    const problemId = problemStatement?.problemId;
    const lastProblemRef = useRef(problemId);
    useEffect(() => {
        if (lastProblemRef.current === problemId) return;
        lastProblemRef.current = problemId;
        setCode(starterFor(language));
        setOutput(null);
        setTestRun(null);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [problemId]);
    
    // Telemetry State
    const pasteCountRef = useRef(0);
    const keystrokesRef = useRef(0);

    const monaco = useMonaco();

    useEffect(() => {
        if (monaco) {
            try {
                // Ensure we don't redefine the theme if it already exists during hot reloads
                monaco.editor.defineTheme("interviewDark", {
                    base: "vs-dark",
                    inherit: true,
                    rules: [],
                    colors: {
                        "editor.background": "#00000000",
                        "editor.lineHighlightBackground": "#ffffff0a"
                    }
                });
                monaco.editor.setTheme("interviewDark");
            } catch (err) {
                console.warn("Monaco theme initialization error:", err);
            }
        }
    }, [monaco]);

    const handleLanguageChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
        const newLang = e.target.value;
        setLanguage(newLang);
        // Swap in the new language's starter only if the code is still untouched.
        const untouched = code === starterFor(language) || code === LANGUAGES.find(l => l.id === language)?.defaultCode;
        if (untouched) setCode(starterFor(newLang));
        setTestRun(null);
        setOutput(null);
    }, [code, language, starterFor]);

    const handleEditorChange = (value: string | undefined, ev: any) => {
        setCode(value || "");
        
        // Track simple keystrokes
        if (ev.changes.length > 0) {
            const change = ev.changes[0];
            // Detect Paste (> 30 characters added at once)
            if (change.text.length > 30) {
                pasteCountRef.current += 1;
            } else if (change.text.length === 1) {
                keystrokesRef.current += 1;
            }
            
            onTelemetryUpdate({
                pasteCount: pasteCountRef.current,
                keystrokes: keystrokesRef.current
            });
        }
    };

    const runCode = async () => {
        setIsRunning(true);
        setOutput(null);
        setTestRun(null);
        try {
            const res = await fetch("/api/execute-code", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                // With a problemId the server runs the visible tests through the harness.
                body: JSON.stringify({ sessionId, language, code, problemId: problemStatement?.problemId })
            });
            
            let data;
            try {
                data = await res.json();
            } catch (e) {
                throw new Error("Execution API returned invalid JSON. Service might be down.");
            }

            if (!res.ok) {
                 throw new Error(data?.error || data?.message || "Unknown API Error");
            }

            if (data.success && data.mode === "tests") {
                setTestRun({ tests: data.tests || [], passed: data.passed ?? 0, total: data.total ?? 0, compileError: data.compileError || "" });
                setOutput({
                    stdout: data.execution?.stdout || "",
                    stderr: data.execution?.stderr || "",
                    compileError: data.execution?.compileError || "",
                    exitCode: data.execution?.exitCode ?? 1,
                });
            } else if (data.success) {
                setOutput({
                    ...data.execution,
                    compileError: typeof data.execution.compileError === 'object' ? JSON.stringify(data.execution.compileError) : data.execution.compileError,
                    stderr: typeof data.execution.stderr === 'object' ? JSON.stringify(data.execution.stderr) : data.execution.stderr,
                    stdout: typeof data.execution.stdout === 'object' ? JSON.stringify(data.execution.stdout) : data.execution.stdout,
                });
            } else {
                throw new Error(typeof data.error === 'object' ? JSON.stringify(data.error) : String(data.error));
            }
        } catch (err: any) {
            console.error("[EXECUTION_ERROR]", err);
            const errorMsg = typeof err.message === 'object' ? JSON.stringify(err.message) : (err.message || String(err));
            setOutput({ stdout: "", stderr: errorMsg, compileError: "", exitCode: 1 });
        } finally {
            setIsRunning(false);
        }
    };

    const handleSubmit = () => {
        onSubmit(code, language);
    };

    return (
        <div className="flex flex-col h-full overflow-hidden rounded-3xl glass-panel border border-brand-fg/5 dark:border-white/5 shadow-md">
            {/* Toolbar */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-brand-fg/5 dark:border-white/5 bg-brand-fg/[0.02] dark:bg-white/[0.02]">
                <div className="flex items-center gap-4">
                    <select 
                        value={language} 
                        onChange={handleLanguageChange}
                        className="rounded-xl border border-brand-fg/10 dark:border-white/10 bg-transparent px-3 py-1.5 text-sm font-semibold text-brand-fg outline-none focus:border-accent-green"
                    >
                        {LANGUAGES.map(lang => (
                            <option key={lang.id} value={lang.id} className="bg-brand-bg text-brand-fg">
                                {lang.name}
                            </option>
                        ))}
                    </select>

                    <button 
                        onClick={() => {
                            setCode(starterFor(language));
                            setOutput(null);
                            setTestRun(null);
                        }}
                        className="text-brand-fg/50 hover:text-brand-fg transition-colors"
                        title="Reset Code"
                    >
                        <RotateCcw size={16} />
                    </button>
                </div>

                <div className="flex items-center gap-3">
                    <button
                        onClick={runCode}
                        disabled={isRunning || isEvaluating}
                        className="flex items-center gap-2 rounded-full border border-accent-green/20 bg-accent-green/10 px-4 py-1.5 text-sm font-bold text-accent-green transition-all hover:bg-accent-green/20 disabled:opacity-50"
                    >
                        {isRunning ? <span className="animate-spin text-lg leading-none">⟳</span> : <Play size={14} />}
                        Run
                    </button>
                    <button
                        onClick={handleSubmit}
                        disabled={isRunning || isEvaluating}
                        className="flex items-center gap-2 rounded-full bg-brand-fg px-4 py-1.5 text-sm font-bold text-brand-bg transition-all hover:opacity-90 disabled:opacity-50"
                    >
                        {isEvaluating ? "Evaluating..." : "Submit Code"}
                    </button>
                </div>
            </div>

            {/* Problem Statement */}
            {(problemStatement || questionText) && (
                <div className="max-h-56 overflow-y-auto border-b border-brand-fg/5 dark:border-white/5 bg-brand-fg/[0.02] dark:bg-white/[0.02] px-4 py-3 space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold uppercase tracking-wider text-accent-green">
                            {problemStatement?.title || "Coding Problem"}
                        </span>
                        {problemStatement?.difficulty && (
                            <span className="px-2 py-0.5 rounded-md bg-accent-green/10 border border-accent-green/20 text-[10px] font-semibold text-accent-green">
                                {problemStatement.difficulty}
                            </span>
                        )}
                        {problemStatement?.category && (
                            <span className="px-2 py-0.5 rounded-md bg-brand-fg/5 dark:bg-white/5 border border-brand-fg/10 dark:border-white/10 text-[10px] font-semibold text-brand-fg/60">
                                {problemStatement.category}
                            </span>
                        )}
                    </div>
                    <p className="text-sm text-brand-fg/80 leading-relaxed whitespace-pre-wrap">
                        {problemStatement?.description || questionText}
                    </p>
                    {problemStatement?.visibleTestCases && problemStatement.visibleTestCases.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-brand-fg/50">Examples</p>
                            {problemStatement.visibleTestCases.map((tc, i) => (
                                <pre key={i} className="rounded-lg bg-black/40 border border-white/5 p-2 text-xs font-mono text-brand-fg/70 whitespace-pre-wrap">
{`Input:  ${tc.input}
Output: ${tc.output}`}
                                </pre>
                            ))}
                        </div>
                    )}
                    {!!problemStatement?.hiddenTestCount && (
                        <p className="text-[11px] text-brand-fg/50">
                            Run checks the examples above. Submit also runs {problemStatement.hiddenTestCount} hidden test cases and measures how your solution scales.
                        </p>
                    )}
                </div>
            )}

            {/* Editor */}
            <div className="flex-1 min-h-[300px] relative">
                <Editor
                    height="100%"
                    language={language}
                    value={code}
                    theme="interviewDark"
                    onChange={handleEditorChange}
                    options={{
                        minimap: { enabled: false },
                        fontSize: 14,
                        fontFamily: "var(--font-geist-mono), monospace",
                        lineHeight: 24,
                        padding: { top: 16, bottom: 16 },
                        scrollBeyondLastLine: false,
                        smoothScrolling: true,
                        cursorBlinking: "smooth",
                        cursorSmoothCaretAnimation: "on",
                        formatOnPaste: true,
                    }}
                />
            </div>

            {/* Output Console */}
            <div className="h-48 border-t border-brand-fg/10 dark:border-white/10 bg-black/50 overflow-hidden flex flex-col">
                <div className="flex items-center gap-2 px-4 py-2 border-b border-white/5 bg-white/5">
                    <Terminal size={14} className="text-brand-fg/50" />
                    <span className="text-xs font-bold uppercase tracking-wider text-brand-fg/50">Execution Console</span>
                </div>
                <div className="flex-1 p-4 overflow-y-auto font-mono text-sm">
                    {!output && !isRunning && (
                        <p className="text-brand-fg/30 italic">Click Run to execute your code...</p>
                    )}
                    {isRunning && (
                        <p className="text-accent-green animate-pulse">Executing in sandbox...</p>
                    )}
                    {testRun && (
                        <div className="space-y-3">
                            <p className={`font-bold ${testRun.passed === testRun.total && testRun.total > 0 ? "text-accent-green" : "text-yellow-400"}`}>
                                {testRun.passed} / {testRun.total} example tests passed
                            </p>
                            {testRun.compileError && (
                                <div>
                                    <p className="flex items-center gap-2 text-red-400 font-bold mb-1">
                                        <AlertTriangle size={14} /> Build Error
                                    </p>
                                    <pre className="text-red-400/80 whitespace-pre-wrap">{testRun.compileError}</pre>
                                </div>
                            )}
                            {!testRun.compileError && testRun.tests.map((t) => (
                                <div key={t.index} className="rounded-lg border border-white/5 bg-white/[0.02] p-2 space-y-1">
                                    <p className={`flex items-center gap-2 font-bold ${t.passed ? "text-accent-green" : "text-red-400"}`}>
                                        {t.passed ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                                        Test {t.index + 1}: {STATUS_LABEL[t.status] || t.status}
                                        {typeof t.timeMs === "number" && <span className="text-[10px] font-normal text-brand-fg/40">{t.timeMs} ms</span>}
                                    </p>
                                    <pre className="text-xs text-brand-fg/70 whitespace-pre-wrap">{`Input:    ${t.input ?? ""}
Expected: ${t.expected ?? ""}${t.actual !== undefined ? `
Output:   ${t.actual}` : ""}`}</pre>
                                    {t.error && <pre className="text-xs text-red-400/80 whitespace-pre-wrap">{t.error}</pre>}
                                    {t.stdout && <pre className="text-xs text-brand-fg/50 whitespace-pre-wrap">{`stdout: ${t.stdout}`}</pre>}
                                </div>
                            ))}
                        </div>
                    )}
                    {output && !testRun && (
                        <div className="space-y-4">
                            {output.compileError && (
                                <div>
                                    <p className="flex items-center gap-2 text-red-400 font-bold mb-1">
                                        <AlertTriangle size={14} /> Build Error
                                    </p>
                                    <pre className="text-red-400/80 whitespace-pre-wrap">{typeof output.compileError === 'object' ? JSON.stringify(output.compileError, null, 2) : String(output.compileError)}</pre>
                                </div>
                            )}
                            {output.stderr && (
                                <div>
                                    <p className="flex items-center gap-2 text-red-400 font-bold mb-1">
                                        <AlertTriangle size={14} /> Runtime Error
                                    </p>
                                    <pre className="text-red-400/80 whitespace-pre-wrap">{typeof output.stderr === 'object' ? JSON.stringify(output.stderr, null, 2) : String(output.stderr)}</pre>
                                </div>
                            )}
                            {output.stdout && (
                                <div>
                                    <p className="flex items-center gap-2 text-accent-green font-bold mb-1">
                                        <CheckCircle2 size={14} /> Standard Output
                                    </p>
                                    <pre className="text-brand-fg/80 whitespace-pre-wrap">{typeof output.stdout === 'object' ? JSON.stringify(output.stdout, null, 2) : String(output.stdout)}</pre>
                                </div>
                            )}
                            {output.exitCode !== 0 && !output.compileError && !output.stderr && (
                                <p className="text-yellow-400">Process exited with code {output.exitCode}</p>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
});

export default CodeEditorPanel;
