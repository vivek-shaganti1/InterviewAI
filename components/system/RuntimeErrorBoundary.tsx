"use client";

import React, { Component, ErrorInfo, ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface Props {
  children: ReactNode;
  fallbackMessage?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class RuntimeErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("RuntimeErrorBoundary caught an error:", error, errorInfo);
    this.setState({ errorInfo });
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center p-6 bg-red-500/10 border border-red-500/20 rounded-xl h-full w-full min-h-[200px]">
          <AlertTriangle className="w-10 h-10 text-red-400 mb-4" />
          <h2 className="text-lg font-bold text-red-100 mb-2">Component Crashed</h2>
          <p className="text-sm text-red-200/80 mb-4 text-center max-w-md">
            {this.props.fallbackMessage || "An unexpected error occurred in this panel."}
          </p>
          <div className="bg-black/40 p-4 rounded-lg w-full max-w-md overflow-auto mb-6 text-xs text-red-300 font-mono max-h-32">
            {this.state.error?.message}
          </div>
          <button
            onClick={this.handleReset}
            className="flex items-center gap-2 px-4 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-200 rounded-lg transition-colors text-sm font-semibold"
          >
            <RotateCcw size={16} />
            Try Again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
