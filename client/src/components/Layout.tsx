import React from 'react';

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  return (
    <div className="min-h-screen w-full relative overflow-hidden bg-[var(--color-bg)] text-[var(--color-text)]">
      <div className="bg-grid" />
      <div className="noise-overlay" />
      <div className="scanline" />

      {/* Dynamic Background Elements */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-[var(--color-primary)] opacity-10 blur-[100px] animate-pulse" />
      <div
        className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-[var(--color-secondary)] opacity-10 blur-[100px] animate-pulse"
        style={{ animationDelay: '2s' }}
      />

      {/* Content Container */}
      <div className="relative z-10 container mx-auto px-4 py-6 max-w-md md:max-w-6xl min-h-screen flex flex-col">
        {children}
      </div>
    </div>
  );
};
