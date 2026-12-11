import { Component } from 'react';
import { InlineAlert } from '../components/feedback/Feedback.jsx';
import { isMockConfiguredInProd } from '../lib/env.js';
import { AppProviders } from './providers.jsx';
import { AdminRouter } from './router.jsx';

class AdminErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto max-w-lg p-8">
          <InlineAlert tone="error" title="Application error">
            An unexpected error occurred in the admin interface. Reload the page to recover.
          </InlineAlert>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  if (isMockConfiguredInProd) {
    return (
      <div className="mx-auto max-w-lg p-8">
        <InlineAlert tone="error" title="Invalid production configuration">
          Mock authentication cannot be enabled in production builds. Configure VITE_ADMIN_DATA_SOURCE=api and rebuild.
        </InlineAlert>
      </div>
    );
  }

  return (
    <AdminErrorBoundary>
      <AppProviders>
        <AdminRouter />
      </AppProviders>
    </AdminErrorBoundary>
  );
}
