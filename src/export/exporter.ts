/**
 * Export (visual-editor spec 11) - the reference compilers run inside the
 * eggscript runtime (in the worker) and zip in python (stdlib zipfile).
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

export function downloadBase64(name: string, b64: string): void {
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
