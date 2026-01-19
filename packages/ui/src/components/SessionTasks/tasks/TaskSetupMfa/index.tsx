import { useClerk, useSession, useUser } from '@clerk/shared/react';
import { useEffect, useMemo } from 'react';

import { useSessionTasksContext, useTaskSetupMFAContext } from '@/contexts/components/SessionTasks';
import { Flow } from '@/customizables';
import { Route, Switch, useRouter } from '@/router';
import { useEnvironment, withCoreSessionSwitchGuard } from '@/ui/contexts';
import { withCardStateProvider } from '@/ui/elements/contexts';
import { getSecondFactorsAvailableToAdd } from '@/ui/utils/mfa';

import { MFA_METHODS_TO_ROUTES_PATH } from './constants';
import { SetupMfaStartScreen } from './SetupMfaStartScreen';
import { SmsCodeFlow } from './SmsCodeFlowScreen';
import { TOTPCodeFlow } from './TOTPCodeFlowScreen';

const TaskSetupMFAInternal = () => {
  const clerk = useClerk();
  const { user } = useUser();
  const { session } = useSession();
  const {
    userSettings: { attributes },
  } = useEnvironment();
  const ctx = useSessionTasksContext();

  const secondFactorsAvailableToAdd = useMemo(
    () => (user ? getSecondFactorsAvailableToAdd(attributes, user) : []),
    [attributes, user],
  );
  const { navigate } = useRouter();
  const { redirectUrlComplete } = useTaskSetupMFAContext();
  const { navigateOnSetActive } = useSessionTasksContext();

  const handleSuccess = () => {
    void clerk.setActive({
      session: session?.id,
      navigate: async ({ session }) => {
        await navigateOnSetActive?.({ session, redirectUrlComplete });

        ctx.shouldAutoNavigateAway.current = true;
      },
    });
  };

  // Making sure we don't auto navigate away from the setup MFA task even if the current task is not `setup-mfa`.
  // This is to prevent the user from being redirected to the home page after setting up MFA
  // as if backup codes are enabled, the user will be redirected without seeing the backup codes
  useEffect(() => {
    const currentTask = session?.currentTask;
    if (currentTask && currentTask.key === 'setup-mfa') {
      ctx.shouldAutoNavigateAway.current = false;
    }
  }, [session?.currentTask, ctx.shouldAutoNavigateAway]);

  return (
    <Flow.Root flow='taskSetupMfa'>
      <Switch>
        <Route index>
          <Flow.Part part='methodSelectionMFA'>
            <SetupMfaStartScreen availableMethods={secondFactorsAvailableToAdd} />
          </Flow.Part>
        </Route>
        <Route path='phone-code'>
          <Flow.Part part='phoneCode2Fa'>
            <SmsCodeFlow onSuccess={handleSuccess} />
          </Flow.Part>
        </Route>
        <Route path='totp'>
          <Flow.Part part='totp2Fa'>
            <TOTPCodeFlow onSuccess={handleSuccess} />
          </Flow.Part>
        </Route>
      </Switch>
    </Flow.Root>
  );
};

export const TaskSetupMfa = withCoreSessionSwitchGuard(withCardStateProvider(TaskSetupMFAInternal));
