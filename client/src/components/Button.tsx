import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
    size?: 'sm' | 'md' | 'lg';
    fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
    children,
    variant = 'primary',
    size = 'md',
    fullWidth = false,
    className = '',
    ...props
}) => {
    const baseStyles = "font-display font-bold uppercase tracking-wider transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed active:scale-95 relative overflow-hidden";

    const variants = {
        primary: "bg-[var(--color-primary)] text-[var(--color-bg-dark)] hover:shadow-[0_0_20px_var(--color-primary)] border border-transparent hover:-translate-y-0.5",
        secondary: "bg-[var(--color-secondary)] text-white hover:shadow-[0_0_20px_var(--color-secondary)] border border-transparent hover:-translate-y-0.5",
        outline: "bg-transparent border-2 border-[var(--color-border)] text-[var(--color-text-main)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] hover:shadow-[0_0_15px_rgba(0,242,234,0.2)]",
        ghost: "bg-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text-main)] hover:bg-[var(--color-bg-card-hover)]"
    };

    const sizes = {
        sm: "px-4 py-2 text-xs rounded-[var(--radius-sm)]",
        md: "px-8 py-3 text-sm rounded-[var(--radius-md)]",
        lg: "px-10 py-4 text-base rounded-[var(--radius-md)]"
    };

    const width = fullWidth ? "w-full" : "";

    return (
        <button
            className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${width} ${className}`}
            {...props}
        >
            {children}
        </button>
    );
};
