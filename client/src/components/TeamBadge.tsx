import React from 'react';
import type { TeamId } from '../types';

interface TeamBadgeProps {
    teamId: TeamId;
    active?: boolean;
    size?: 'sm' | 'md' | 'lg';
}

export const TeamBadge: React.FC<TeamBadgeProps> = ({ teamId, active = false, size = 'md' }) => {
    const colors = teamId === 'A'
        ? "text-[var(--color-secondary)] border-[var(--color-secondary)] shadow-[0_0_10px_rgba(255,0,85,0.3)]"
        : "text-[var(--color-primary)] border-[var(--color-primary)] shadow-[0_0_10px_rgba(0,242,234,0.3)]";

    const activeStyles = active
        ? `bg-opacity-20 ${teamId === 'A' ? 'bg-[var(--color-secondary)] shadow-[0_0_20px_rgba(255,0,85,0.6)]' : 'bg-[var(--color-primary)] shadow-[0_0_20px_rgba(0,242,234,0.6)]'} scale-110`
        : "opacity-70 grayscale-[0.5]";

    const sizes = {
        sm: "w-8 h-8 text-xs border",
        md: "w-12 h-12 text-sm border-2",
        lg: "w-16 h-16 text-base border-2"
    };

    return (
        <div className={`
      rounded-full flex items-center justify-center font-bold font-display transition-all duration-300
      ${colors} ${activeStyles} ${sizes[size]}
    `}>
            {teamId}
        </div>
    );
};
