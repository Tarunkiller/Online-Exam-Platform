import React from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { java } from '@codemirror/lang-java';
import { python } from '@codemirror/lang-python';

interface CodeEditorProps {
  language: 'python' | 'java';
  value: string;
  onChange: (value: string) => void;
}

export const CodeEditor: React.FC<CodeEditorProps> = ({ language, value, onChange }) => (
  <CodeMirror
    key={language}
    value={value}
    onChange={onChange}
    height="420px"
    theme="light"
    extensions={language === 'python' ? [python()] : [java()]}
    basicSetup={{
      lineNumbers: true,
      highlightActiveLine: true,
      highlightActiveLineGutter: true,
      foldGutter: true,
      tabSize: 4,
      indentOnInput: true,
    }}
    className="overflow-hidden rounded-2xl border border-slate-800 text-sm"
  />
);
