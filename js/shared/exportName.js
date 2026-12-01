// One file-name pattern for everything the apps download (improvements F14): <name>_<thing>_<app>.<ext>, where the
// name (a league or draft) and the week are left out when there is none: How_I_Met_Your_Punter_Week_9_Lineup_MLS.png,
// Week_7_Recap_MLS.png, MDS_Backup_2026_12_01.json. Letters, digits and underscores only; the league or draft name is
// cut to NAME_MAX characters so the rest of the name always fits. boot.js's rescue backup is a plain script and spells
// the same pattern by hand ('MLS_Backup_' / 'MDS_Backup_' + the date with underscores).
const NAME_MAX = 40;

// Letters, digits and underscores: accents dropped, every other run (spaces, punctuation, emoji) becomes one "_".
export const safeNamePart = (text) => String(text ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

// parts: { name, week, thing, app: 'MLS' | 'MDS', ext }
export function exportFileName({ name, week, thing, app, ext = 'png' }) {
    const who = safeNamePart(name).slice(0, NAME_MAX).replace(/_+$/, '');
    return [who, week != null && week !== '' ? `Week_${safeNamePart(week)}` : '', safeNamePart(thing), app]
        .filter(Boolean).join('_') + '.' + ext;
}

// The backups, app first (the date is their "when"): MLS_Backup_2026_12_01.json
export const backupFileName = (app) => `${app}_Backup_${new Date().toISOString().slice(0, 10).replace(/-/g, '_')}.json`;
