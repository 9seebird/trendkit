import { EverydayPage, everydayMetadata } from "../_everyday/EverydayPage";
import { QueueCreate } from "../_everyday/QueueTool";

export const metadata = everydayMetadata("queue-display");

export default function Page() {
  return <EverydayPage slug="queue-display"><QueueCreate /></EverydayPage>;
}
