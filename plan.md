# Wavelength Game Execution Plan

This plan outlines the steps to build a single-lobby, browser-based Wavelength party game.

## Phase 1: Project Initialization & Setup
- [ ] Initialize project structure (Client + Server)
- [ ] Set up Node.js + Express server foundation
- [ ] Set up Socket.io for real-time bidirectional communication
- [ ] Set up Vite + React for the frontend
- [ ] Configure global CSS variables for the "Bold Aesthetic" (Theme: **"Cyber-Organic"** - high contrast, neon accents on dark organic shapes)
- [ ] Create basic shared types/interfaces (Player, GameState, etc.)

## Phase 2: Core Game Logic (Backend)
- [ ] Implement `GameState` class to manage the single lobby
- [ ] Implement `Player` management (join, leave, team assignment)
- [ ] Implement `Round` logic (Psychic selection, Spectrum generation, Target generation)
- [ ] Implement Scoring logic (Inner/Outer bands, distance calculation)
- [ ] Create Socket.io event handlers:
    - [ ] `join_game`
    - [ ] `update_team`
    - [ ] `start_game`
    - [ ] `become_psychic`
    - [ ] `submit_guess`
    - [ ] `reset_game`

## Phase 3: Frontend - Foundation & Design System
- [ ] Create `index.css` with custom fonts (e.g., a distinctive display font) and variable definitions
- [ ] Build `Layout` component with dynamic background (e.g., moving gradient or noise texture)
- [ ] Build reusable UI components:
    - [ ] `Button` (distinctive hover/active states)
    - [ ] `Card` (glassmorphism or solid bold borders)
    - [ ] `TeamBadge`

## Phase 4: Frontend - Views & Interactions
- [ ] **Lobby View**:
    - [ ] Input for Player Name
    - [ ] Team Selection (Team A / Team B)
    - [ ] List of current players
    - [ ] "Start Game" button (Host/Everyone)
- [ ] **Main Board View (Laptop)**:
    - [ ] Scoreboard (Team A vs Team B)
    - [ ] Current Turn Indicator
    - [ ] The "Spectrum" Visualizer (The core visual element)
    - [ ] Reveal Animation handling
- [ ] **Player View - Psychic**:
    - [ ] Secret View: Spectrum Card + Target Position
    - [ ] "Say Clue" Prompt
- [ ] **Player View - Guesser**:
    - [ ] Interactive Spectrum Slider (Smooth drag physics)
    - [ ] Real-time cursor updates (optional but nice) or just final submission
    - [ ] "Lock In" button
- [ ] **Player View - Spectator**:
    - [ ] "Waiting for Clue" / "Waiting for Guess" status

## Phase 5: Polish & "Juice"
- [ ] Implement **Spectrum Reveal Animation**:
    - [ ] Cover slides open / Target fades in
    - [ ] Score bands pulse
    - [ ] Points fly to scoreboard
- [ ] Add sound effects (optional, if time permits, for reveal/score)
- [ ] Ensure mobile responsiveness for Player Views
- [ ] Verify "Reconnect" flow (refreshing page rejoins session)

## Phase 6: Verification
- [ ] Manual Test: Simulate 1 Host + 2 Phones (Incognito tabs)
- [ ] Verify Scoring Math
- [ ] Verify Turn Rotation
- [ ] Verify Reset/New Game flow
