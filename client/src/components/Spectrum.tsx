import React, { useState, useEffect, useRef } from 'react';
import type { SpectrumCard } from '../types';

interface SpectrumProps {
    card: SpectrumCard | null;
    target: number | null; // 0-100
    guess: number | null; // 0-100
    revealed: boolean;
    interactive?: boolean;
    onGuessChange?: (val: number) => void;
    disabled?: boolean;
}

export const Spectrum: React.FC<SpectrumProps> = ({
    card,
    target,
    guess,
    revealed,
    interactive = false,
    onGuessChange,
    disabled = false
}) => {
    const [localGuess, setLocalGuess] = useState(guess || 50);
    const svgRef = useRef<SVGSVGElement>(null);
    const isDragging = useRef(false);

    useEffect(() => {
        if (guess !== null) {
            setLocalGuess(guess);
        }
    }, [guess]);

    if (!card) return null;

    // SVG Geometry Constants
    const RADIUS = 120;
    const STROKE_WIDTH = 24;
    const CENTER_X = 150;
    const CENTER_Y = 150;

    // Convert 0-100 to angle (180 degree arc: -90 to 90)
    const valueToAngle = (val: number) => (val / 100) * 180 - 90;

    // Convert angle to cartesian coordinates
    const polarToCartesian = (centerX: number, centerY: number, radius: number, angleInDegrees: number) => {
        const angleInRadians = (angleInDegrees - 180) * Math.PI / 180.0;
        return {
            x: centerX + (radius * Math.cos(angleInRadians)),
            y: centerY + (radius * Math.sin(angleInRadians))
        };
    };

    const calculateAngleFromEvent = (clientX: number, clientY: number) => {
        if (!svgRef.current) return 50;
        const rect = svgRef.current.getBoundingClientRect();
        const x = clientX - rect.left - CENTER_X;
        const y = clientY - rect.top - CENTER_Y;

        // Calculate angle in radians
        let angle = Math.atan2(y, x);
        // Convert to degrees and adjust for our coordinate system
        let degrees = angle * (180 / Math.PI) + 180;

        // Clamp to 0-180 range (the semi-circle)
        if (degrees < 0) degrees = 0;
        if (degrees > 180) degrees = 180;

        return (degrees / 180) * 100;
    };

    const handleMouseDown = (e: React.MouseEvent) => {
        if (!interactive || disabled) return;
        isDragging.current = true;
        const newVal = calculateAngleFromEvent(e.clientX, e.clientY);
        setLocalGuess(newVal);
        onGuessChange?.(newVal);
    };

    const handleMouseMove = (e: MouseEvent) => {
        if (!isDragging.current || !interactive || disabled) return;
        const newVal = calculateAngleFromEvent(e.clientX, e.clientY);
        setLocalGuess(newVal);
        onGuessChange?.(newVal);
    };

    const handleMouseUp = () => {
        isDragging.current = false;
    };

    const handleTouchStart = (e: React.TouchEvent) => {
        if (!interactive || disabled) return;
        isDragging.current = true;
        const touch = e.touches[0];
        const newVal = calculateAngleFromEvent(touch.clientX, touch.clientY);
        setLocalGuess(newVal);
        onGuessChange?.(newVal);
    };

    const handleTouchMove = (e: React.TouchEvent) => {
        if (!isDragging.current || !interactive || disabled) return;
        const touch = e.touches[0];
        const newVal = calculateAngleFromEvent(touch.clientX, touch.clientY);
        setLocalGuess(newVal);
        onGuessChange?.(newVal);
    };

    const handleTouchEnd = () => {
        isDragging.current = false;
    };

    useEffect(() => {
        if (interactive) {
            window.addEventListener('mousemove', handleMouseMove);
            window.addEventListener('mouseup', handleMouseUp);
            return () => {
                window.removeEventListener('mousemove', handleMouseMove);
                window.removeEventListener('mouseup', handleMouseUp);
            };
        }
    }, [interactive, disabled]);

    // Target Band Calculations
    const renderTargetBand = () => {
        if (target === null || (!revealed && interactive)) return null;

        const targetAngle = valueToAngle(target);
        // Widths in degrees for scoring bands (5/10/15):
        // 5% of 180 = 9 deg, 10% = 18 deg, 15% = 27 deg

        const createArc = (widthDegrees: number, color: string, opacity: number) => {
            const startAngle = targetAngle - (widthDegrees / 2);
            const endAngle = targetAngle + (widthDegrees / 2);

            const start = polarToCartesian(CENTER_X, CENTER_Y, RADIUS, startAngle + 90);
            const end = polarToCartesian(CENTER_X, CENTER_Y, RADIUS, endAngle + 90);

            const largeArcFlag = widthDegrees <= 180 ? "0" : "1";

            const d = [
                "M", start.x, start.y,
                "A", RADIUS, RADIUS, 0, largeArcFlag, 1, end.x, end.y
            ].join(" ");

            return (
                <path
                    d={d}
                    fill="none"
                    stroke={color}
                    strokeWidth={STROKE_WIDTH}
                    strokeOpacity={opacity}
                    strokeLinecap="butt"
                />
            );
        };

        return (
            <g className={`transition-opacity duration-1000 ${revealed ? 'opacity-100' : 'opacity-0'}`}>
                {createArc(27, "#ffaa00", 0.3)} {/* Outer */}
                {createArc(18, "#ffaa00", 0.6)} {/* Middle */}
                {createArc(9, "#ffffff", 1.0)}  {/* Inner */}
            </g>
        );
    };

    const guessAngle = valueToAngle(localGuess);

    return (
        <div className="flex flex-col items-center w-full max-w-3xl mx-auto select-none">
            {/* Labels */}
            {/* Labels */}
            <div className="flex justify-between w-full mb-4 px-4 md:px-8">
                <div className="text-left w-1/2 pr-2">
                    <span className="block text-[10px] md:text-sm font-bold text-[var(--color-text-muted)] uppercase tracking-wider">Left Extreme</span>
                    <span className="text-lg md:text-3xl font-display font-bold text-[var(--color-secondary)] drop-shadow-[0_0_10px_rgba(255,0,85,0.5)] leading-tight block">
                        {card.leftLabel}
                    </span>
                </div>
                <div className="text-right w-1/2 pl-2">
                    <span className="block text-[10px] md:text-sm font-bold text-[var(--color-text-muted)] uppercase tracking-wider">Right Extreme</span>
                    <span className="text-lg md:text-3xl font-display font-bold text-[var(--color-primary)] drop-shadow-[0_0_10px_rgba(0,242,234,0.5)] leading-tight block">
                        {card.rightLabel}
                    </span>
                </div>
            </div>

            {/* The Dial */}
            <div className="relative w-full max-w-[500px] aspect-[2/1]">
                <svg
                    ref={svgRef}
                    viewBox="0 0 300 160"
                    className={`w-full h-full overflow-visible ${interactive && !disabled ? 'cursor-pointer' : ''}`}
                    onMouseDown={handleMouseDown}
                    onTouchStart={handleTouchStart}
                    onTouchMove={handleTouchMove}
                    onTouchEnd={handleTouchEnd}
                >
                    {/* Defs for gradients/shadows */}
                    <defs>
                        <linearGradient id="dialGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="var(--color-secondary)" />
                            <stop offset="50%" stopColor="var(--color-accent)" />
                            <stop offset="100%" stopColor="var(--color-primary)" />
                        </linearGradient>
                        <filter id="glow">
                            <feGaussianBlur stdDeviation="4" result="coloredBlur" />
                            <feMerge>
                                <feMergeNode in="coloredBlur" />
                                <feMergeNode in="SourceGraphic" />
                            </feMerge>
                        </filter>
                    </defs>

                    {/* Background Arc */}
                    <path
                        d="M 30 150 A 120 120 0 0 1 270 150"
                        fill="none"
                        stroke="var(--color-bg-card-hover)"
                        strokeWidth={STROKE_WIDTH}
                        strokeLinecap="round"
                    />

                    {/* Colored Gradient Arc (The Spectrum) */}
                    <path
                        d="M 30 150 A 120 120 0 0 1 270 150"
                        fill="none"
                        stroke="url(#dialGradient)"
                        strokeWidth={STROKE_WIDTH}
                        strokeLinecap="round"
                        opacity="0.3"
                    />

                    {/* Target Band (Hidden/Revealed) */}
                    {renderTargetBand()}

                    {/* Center Cover (The "Hinge") */}
                    <circle cx="150" cy="150" r="15" fill="var(--color-bg-card)" stroke="var(--color-border)" strokeWidth="2" />

                    {/* Needle */}
                    <g className="transition-transform duration-100 ease-out origin-[150px_150px]" style={{ transform: `rotate(${guessAngle}deg)` }}>
                        {/* Needle Line */}
                        <line
                            x1="150"
                            y1="150"
                            x2="150"
                            y2="20"
                            stroke="var(--color-text-main)"
                            strokeWidth="4"
                            strokeLinecap="round"
                            filter="url(#glow)"
                        />
                        {/* Needle Head */}
                        <circle cx="150" cy="20" r="6" fill="var(--color-text-main)" filter="url(#glow)" />
                    </g>

                </svg>

                {/* Cover bottom half to make it a perfect semi-circle illusion if needed, though SVG viewBox handles it */}
            </div>
        </div>
    );
};
