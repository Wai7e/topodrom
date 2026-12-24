// Собирает PROGRAM.md из данных упражнений: node tools/program.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
globalThis.window = globalThis;
for (const f of ['mesh', 'analysis', 'shapes', 'ex-1', 'ex-2', 'ex-3', 'ex-4']) require(path.join(root, 'js', f + '.js'));
const NAMES = {}; for (const [, k, n] of fs.readFileSync(path.join(root, 'js', 'editor.js'), 'utf8').matchAll(/^\s{4}(\w+): \{ name: '([^']+)'/gm)) NAMES[k] = n;
const kind = { edit: 'исправить сетку', find: 'найти', choose: 'выбрать из трёх' };
let o = `# Программа: ${TD.ex.length} упражнения в ${TD.chapters.length} главах\n\nФайл собран из данных самих упражнений командой \`node tools/program.js\`, поэтому всегда совпадает с сайтом. План целиком: [PLAN.md](PLAN.md).\n`, n = 0;
for (const c of TD.chapters) {
  o += `\n## ${c.title}\n\n${c.lead}\n`;
  for (const e of TD.ex.filter((x) => x.ch === c.id)) {
    o += `\n### ${++n}. ${e.title}\n\n**Задание.** ${e.task}\n\nТип: ${kind[e.type]}.`;
    if (e.type === 'edit') o += ` Инструменты: ${e.tools.map((t) => NAMES[t] || t).join(', ')}. Ходов в эталоне: ${TD.par(e)}.`;
    o += `\n\n**Как сделать**\n\n${e.how.map((h, i) => `${i + 1}. ${h}`).join('\n')}\n`;
    if (e.goals.length) o += `\n**Засчитывается, когда**\n\n${e.goals.map((g) => `- ${g.text}`).join('\n')}\n`;
    if (e.options) o += `\n**Варианты**\n\n${e.options.map((q) => `- ${q.label}${q.ok ? ' (верно)' : ''}. ${q.say}`).join('\n')}\n`;
    o += `\n**Зачем.** ${e.why}\n\n**Подсказки.** ${e.hints.join(' ')}\n\n**Правило.** ${e.rule}\n\n**В Blender.** ${e.blender}\n`;
  }
}
fs.writeFileSync(path.join(root, 'PROGRAM.md'), o.replace(/<[^>]+>/g, '')); console.log('PROGRAM.md:', n, 'упражнений');
