// The preview never touches disk; these exist only so server modules load.
const no = () => { throw new Error('no filesystem in preview'); };
export const existsSync = () => false, mkdirSync = () => {}, readFileSync = no, writeFileSync = () => {}, renameSync = () => {}, unlinkSync = () => {}, readdirSync = () => [];
export default { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, unlinkSync, readdirSync };
