import "./tools.css";
import ToolsScrollTop from "./ToolsScrollTop";

export default function ToolsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}<ToolsScrollTop /></>;
}
