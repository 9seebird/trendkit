import type { ToolGuide as Guide } from "@/lib/tool-guides";

export default function ToolGuide({ guide }: { guide: Guide }) {
  return <section className="tk-guide" aria-label="도구 사용 안내">
    <h2>{guide.heading}</h2><p>{guide.use}</p>
    <ol>{guide.steps.map(step => <li key={step}>{step}</li>)}</ol>
    <div className="tk-guide-example"><h3>사용 예시</h3><dl><dt>입력</dt><dd>{guide.example.input}</dd><dt>결과</dt><dd>{guide.example.output}</dd></dl></div>
    <h3>입력할 때 확인할 점</h3><p>{guide.note}</p>
  </section>;
}
