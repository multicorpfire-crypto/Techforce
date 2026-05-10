import { ManagerMessages } from "../manager/ManagerMessages";

export function TechMessages() {
  // Technician messaging uses the same UI, but their thread list is restricted by the API
  return <ManagerMessages />;
}
