const names = ['dev', 'test'];

export const turn = Math.max(0, names.indexOf(process.argv[2] ?? ''));
export const file = (name: string) => `eval/${names[turn]}/${name}`;
