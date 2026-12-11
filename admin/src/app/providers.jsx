import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { ToastProvider } from '../components/feedback/ToastProvider.jsx';
import { ThemeProvider } from '../context/ThemeContext.jsx';
import { adminQueryClient } from '../lib/queryClient.js';

export function AppProviders({ children }) {
  return (
    <QueryClientProvider client={adminQueryClient}>
      <ThemeProvider>
        <ToastProvider>
          <BrowserRouter>{children}</BrowserRouter>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
