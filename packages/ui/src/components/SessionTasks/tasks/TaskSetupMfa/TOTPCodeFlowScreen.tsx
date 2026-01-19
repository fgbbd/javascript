import { useClerk, useReverification, useSession, useUser } from '@clerk/shared/react';
import type { TOTPResource } from '@clerk/shared/types';
import React, { useRef } from 'react';

import { QRCode, useWizard, Wizard } from '@/common';
import { MfaBackupCodeList } from '@/components/UserProfile/MfaBackupCodeList';
import { useSessionTasksContext, useTaskSetupMfaContext } from '@/contexts/components/SessionTasks';
import { useRouter } from '@/router';
import { Button, Col, descriptors, Flex, localizationKeys, Text } from '@/ui/customizables';
import { Card } from '@/ui/elements/Card';
import { SuccessPage } from '@/ui/elements/SuccessPage';
import { SharedFooterActionForSignOut } from './shared';
import { useCardState, withCardStateProvider } from '@/elements/contexts';
import { FormContainer } from '@/elements/FormContainer';
import { useFieldOTP } from '@/elements/CodeControl';
import { Form } from '@/elements/Form';
import { FormButtonContainer } from '@/elements/FormButtons';
import { handleError } from '@/utils/errorHandler';
import { FullHeightLoader } from '@/elements/FullHeightLoader';
import { ClipboardInput } from '@/elements/ClipboardInput';
import { Header } from '@/elements/Header';
import { isClerkRuntimeError } from '@clerk/shared/error';
import { Check, ClipboardOutline } from '@/icons';

type SuccessScreenProps = {
  resourceRef: React.MutableRefObject<TOTPResource | undefined>;
  onFinish: () => void;
};

type VerifyTOTPProps = {
  onSuccess: () => void;
  onReset: () => void;
  resourceRef: React.MutableRefObject<TOTPResource | undefined>;
};

type AddAuthenticatorAppProps = {
  onSuccess: () => void;
  onReset: () => void;
};

type DisplayFormat = 'qr' | 'uri';

export const AddAuthenticatorApp = withCardStateProvider((props: AddAuthenticatorAppProps) => {
  const { onSuccess, onReset } = props;
  const { user } = useUser();
  const card = useCardState();
  const createTOTP = useReverification(() => user?.createTOTP());
  const [totp, setTOTP] = React.useState<TOTPResource | undefined>(undefined);
  const [displayFormat, setDisplayFormat] = React.useState<DisplayFormat>('qr');

  React.useEffect(() => {
    if (!user) {
      return;
    }

    void createTOTP()
      .then(totp => setTOTP(totp))
      .catch(err => {
        if (isClerkRuntimeError(err) && err.code === 'reverification_cancelled') {
          return close();
        }
        return handleError(err, [], card.setError);
      });
  }, []);

  return (
    <>
      <FormContainer
        headerTitle={localizationKeys('userProfile.mfaTOTPPage.title')}
        headerTitleTextVariant='h2'
        headerSubtitle={
          displayFormat == 'qr'
            ? localizationKeys('userProfile.mfaTOTPPage.authenticatorApp.infoText__ableToScan')
            : localizationKeys('userProfile.mfaTOTPPage.authenticatorApp.infoText__unableToScan')
        }
      >
        {!totp && <FullHeightLoader />}

        {totp && (
          <>
            <Col gap={4}>
              {displayFormat == 'qr' && (
                <QRCode
                  justify='center'
                  url={totp.uri || ''}
                />
              )}

              {displayFormat == 'uri' && (
                <>
                  <Text
                    colorScheme='secondary'
                    localizationKey={localizationKeys(
                      'userProfile.mfaTOTPPage.authenticatorApp.inputLabel__unableToScan1',
                    )}
                  />

                  <ClipboardInput
                    value={totp.secret}
                    copyIcon={ClipboardOutline}
                    copiedIcon={Check}
                  />
                </>
              )}
            </Col>
            <Col
              sx={theme => ({
                gap: theme.space.$8,
              })}
            >
              {displayFormat == 'qr' && (
                <Button
                  variant='outline'
                  textVariant='buttonLarge'
                  onClick={() => setDisplayFormat('uri')}
                  localizationKey={localizationKeys(
                    'userProfile.mfaTOTPPage.authenticatorApp.buttonUnableToScan__nonPrimary',
                  )}
                />
              )}
              {displayFormat == 'uri' && (
                <Button
                  variant='outline'
                  block
                  textVariant='buttonLarge'
                  onClick={() => setDisplayFormat('qr')}
                  localizationKey={localizationKeys(
                    'userProfile.mfaTOTPPage.authenticatorApp.buttonAbleToScan__nonPrimary',
                  )}
                />
              )}
              <FormButtonContainer
                sx={theme => ({
                  flexDirection: 'column',
                  gap: theme.space.$4,
                })}
              >
                <Button
                  block
                  onClick={onSuccess}
                  hasArrow
                  localizationKey={localizationKeys('userProfile.formButtonPrimary__continue')}
                  elementDescriptor={descriptors.formButtonPrimary}
                />

                <Button
                  block
                  variant='ghost'
                  onClick={onReset}
                  localizationKey={localizationKeys('userProfile.formButtonReset')}
                  elementDescriptor={descriptors.formButtonReset}
                />
              </FormButtonContainer>
            </Col>
          </>
        )}
      </FormContainer>
    </>
  );
});

export const VerifyTOTP = withCardStateProvider((props: VerifyTOTPProps) => {
  const { onSuccess, onReset, resourceRef } = props;
  const { user } = useUser();

  const otp = useFieldOTP<TOTPResource>({
    onCodeEntryFinished: (code, resolve, reject) => {
      user
        ?.verifyTOTP({ code })
        .then((totp: TOTPResource) => resolve(totp))
        .catch(reject);
    },
    onResolve: a => {
      resourceRef.current = a;
      onSuccess();
    },
  });

  return (
    <FormContainer
      headerTitle={localizationKeys('userProfile.mfaTOTPPage.title')}
      headerTitleTextVariant='h2'
      headerSubtitle={localizationKeys('userProfile.mfaTOTPPage.verifySubtitle')}
    >
      <Col>
        <Form.OTPInput
          {...otp}
          label={localizationKeys('userProfile.mfaTOTPPage.verifyTitle')}
          description={localizationKeys('userProfile.mfaTOTPPage.verifySubtitle')}
        />
      </Col>

      <FormButtonContainer
        sx={theme => ({
          flexDirection: 'column',
          gap: theme.space.$4,
        })}
      >
        <Button
          onClick={() => otp.onFakeContinue()}
          isDisabled={otp.isLoading}
          hasArrow
          block
          localizationKey={localizationKeys('userProfile.formButtonPrimary__continue')}
          elementDescriptor={descriptors.formButtonPrimary}
        />
        <Button
          onClick={() => onReset?.()}
          variant='ghost'
          block
          isDisabled={otp.isLoading}
          localizationKey={localizationKeys('userProfile.formButtonReset')}
          elementDescriptor={descriptors.formButtonReset}
        />
      </FormButtonContainer>
    </FormContainer>
  );
});

const SuccessScreen = (props: SuccessScreenProps) => {
  const { resourceRef, onFinish } = props;

  return (
    <SuccessPage
      title={localizationKeys('taskSetupMfa.smsCode.success.title')}
      subtitle={localizationKeys('taskSetupMfa.smsCode.success.message1')}
      onFinish={onFinish}
      contents={
        <MfaBackupCodeList
          backupCodes={resourceRef.current?.backupCodes}
          subtitle={localizationKeys('taskSetupMfa.smsCode.success.message2')}
        />
      }
      finishLabel={localizationKeys('taskSetupMfa.smsCode.success.finishButton')}
      finishButtonProps={{
        block: true,
        hasArrow: true,
      }}
    />
  );
};

type TOTPCodeFlowProps = {
  onSuccess: () => void;
};

export const TOTPCodeFlow = (props: TOTPCodeFlowProps) => {
  const { onSuccess } = props;
  const { navigate } = useRouter();

  const ref = useRef<TOTPResource>();
  const wizard = useWizard({ defaultStep: 0 });

  const handleReset = () => {
    void navigate(`../`);
  };

  return (
    <Card.Root>
      <Card.Content>
        <Wizard
          {...wizard.props}
          animate={false}
        >
          {/* Step 0: Add new authenticator app (default if no available authenticator apps) */}
          <AddAuthenticatorApp
            onSuccess={() => wizard.goToStep(1)}
            onReset={handleReset}
          />
          {/* Step 1: Verify TOTP */}
          <VerifyTOTP
            onSuccess={() => wizard.goToStep(2)}
            onReset={() => wizard.goToStep(0)}
            resourceRef={ref}
          />
          {/* Step 3: Success with backup codes */}
          <SuccessScreen
            resourceRef={ref}
            onFinish={onSuccess}
          />
        </Wizard>
      </Card.Content>
      <Card.Footer>
        <SharedFooterActionForSignOut />
      </Card.Footer>
    </Card.Root>
  );
};
