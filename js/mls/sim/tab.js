// --- THE MATCHUP SIMULATOR'S CODE, AS ONE MODULE (improvements S20) ---
// What js/mls/lazy.js loads the first time a simulation or a player lookup is asked for. Reach it through lazy.js's
// `simulator`, never with an import. The playoff odds, win chances and Clinch Watch are start-up code (sim/stats.js and co.).
export { clearSimResults, isSimulationRunning } from './ui.js';
export { lookupSimPlayer, runMatchupSim } from './matchup.js';
