import { Component, ReactNode } from 'react';

interface State { hasError: boolean; }

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error('Render error caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#102a43', color: '#fff', fontFamily: 'Cairo, sans-serif' }}>
          <h2 style={{ fontSize: '20px', marginBottom: '8px' }}>حدث خطأ غير متوقع</h2>
          <p style={{ color: '#9fb3c8', fontSize: '14px' }}>يرجى تحديث الصفحة</p>
          <button onClick={() => window.location.reload()} style={{ marginTop: '16px', padding: '10px 24px', background: '#1b9aaa', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontFamily: 'Cairo, sans-serif' }}>
            تحديث الصفحة
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
