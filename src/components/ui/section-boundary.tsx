import { Component, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

interface Props {
  children: ReactNode;
  /** Shown in the fallback, e.g. "applicants". */
  label?: string;
}

interface State {
  error: boolean;
}

/** Keeps a failing panel/drawer/widget from taking down the whole page. */
export class SectionBoundary extends Component<Props, State> {
  override state: State = { error: false };

  static getDerivedStateFromError(): State {
    return { error: true };
  }

  override componentDidCatch(error: unknown) {
    console.error(`[section-boundary${this.props.label ? `: ${this.props.label}` : ""}]`, error);
  }

  override render() {
    if (this.state.error) {
      return (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
          <p className="font-medium text-destructive">Something went wrong{this.props.label ? ` in ${this.props.label}` : ""}.</p>
          <Button size="sm" variant="outline" className="mt-2" onClick={() => this.setState({ error: false })}>
            Retry
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}
