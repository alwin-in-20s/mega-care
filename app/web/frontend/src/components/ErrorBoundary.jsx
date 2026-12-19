import { Component } from "react";

export default class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    return this.state.error
      ? <p className="text-red-600 p-6">Something broke: {String(this.state.error.message || this.state.error)}</p>
      : this.props.children;
  }
}