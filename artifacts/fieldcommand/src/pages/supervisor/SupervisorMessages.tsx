import { ManagerMessages } from "../manager/ManagerMessages";

export function SupervisorMessages() {
  // The supervisor messaging view is structurally identical to the manager view, 
  // just with a restricted set of threads (which the API handles).
  return <ManagerMessages />;
}
