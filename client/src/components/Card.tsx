import React from 'react';

interface CardProps {
    children: React.ReactNode;
    className?: string;
    title?: string;
}

export const Card: React.FC<CardProps> = ({ children, className = '', title }) => {
    return (
        <div className={`glass-panel rounded-[var(--radius-lg)] p-8 shadow-lg ${className}`}>
            {title && (
                <h3 className="text-[var(--color-text-muted)] text-xs font-bold uppercase mb-6 tracking-[0.2em] border-b border-[var(--color-border)] pb-2">
                    {title}
                </h3>
            )}
            {children}
        </div>
    );
};
