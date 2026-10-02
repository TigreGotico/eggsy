/**
 * Export (visual-editor spec section 11) - runs the reference compilers inside
 * the pyodide runtime and hands the kid a zip download:
 *  - Export -> OVOS skill (OVOSSkillCompiler)
 *  - Export -> standalone chatbot (CliCompiler)
 *  - Graduate to text: the .eggscript download (the text IDE is a separate app)
 */
import type { PyodideApi } from '../sim/runtime';

export function addExportGlue(pyodide: PyodideApi): void {
  pyodide.runPython(
    [
      'import base64, os, shutil, zipfile',
      'from eggscript.compilers import OVOSSkillCompiler, CliCompiler',
      '',
      'def _export(path, out, compiler_cls):',
      '    shutil.rmtree(out, ignore_errors=True)',
      '    c = compiler_cls()',
      '    c.load_eggscript_file(path)',
      '    c.export(out)',
      '    zip_path = out + ".zip"',
      '    if os.path.exists(zip_path):',
      '        os.remove(zip_path)',
      '    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as z:',
      '        for root, dirs, files in os.walk(out):',
      '            for f in files:',
      '                full = os.path.join(root, f)',
      '                z.write(full, os.path.relpath(full, out))',
      '    return base64.b64encode(open(zip_path, "rb").read()).decode()',
      '',
      'def _export_skill(path):',
      '    return _export(path, "/tmp/skill-out", OVOSSkillCompiler)',
      '',
      'def _export_chatbot(path):',
      '    return _export(path, "/tmp/chatbot-out", CliCompiler)',
    ].join('\n'),
  );
}

function downloadBase64(name: string, b64: string): void {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function exportSkill(pyodide: PyodideApi, text: string, name = 'skill'): void {
  pyodide.FS.writeFile('/tmp/export.eggscript', text);
  const g = pyodide.globals as unknown as { get(k: string): (...a: unknown[]) => unknown };
  const b64 = g.get('_export_skill')('/tmp/export.eggscript') as string;
  downloadBase64(`${name}-ovos-skill.zip`, b64);
}

export function exportChatbot(pyodide: PyodideApi, text: string, name = 'skill'): void {
  pyodide.FS.writeFile('/tmp/export.eggscript', text);
  const g = pyodide.globals as unknown as { get(k: string): (...a: unknown[]) => unknown };
  const b64 = g.get('_export_chatbot')('/tmp/export.eggscript') as string;
  downloadBase64(`${name}-chatbot.zip`, b64);
}
