import { ManagerMessages } from "../manager/ManagerMessages";

export function CustomerMessages() {
  // Customer messaging uses the same UI, but their thread list is restricted by the API
  return <ManagerMessages />;
}
