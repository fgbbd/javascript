import { useClerk, useReverification, useSession, useUser } from '@clerk/shared/react';
import type { PhoneNumberResource, UserResource } from '@clerk/shared/types';
import React, { useRef } from 'react';

import { useWizard, Wizard } from '@/common';
import { MfaBackupCodeList } from '@/components/UserProfile/MfaBackupCodeList';
import { useEnvironment } from '@/contexts';
import { useSessionTasksContext, useTaskSetupMFAContext } from '@/contexts/components/SessionTasks';
import { Action, Actions } from '@/elements/Actions';
import { useCardState } from '@/elements/contexts';
import { Form } from '@/elements/Form';
import { FormButtonContainer } from '@/elements/FormButtons';
import { PreviewButton } from '@/elements/PreviewButton';
import { Add } from '@/icons';
import { useRouter } from '@/router';
import { Button, Col, descriptors, Flex, Flow, localizationKeys, Text } from '@/ui/customizables';
import { Card } from '@/ui/elements/Card';
import { Header } from '@/ui/elements/Header';
import { SuccessPage } from '@/ui/elements/SuccessPage';
import { handleError } from '@/ui/utils/errorHandler';
import { getFlagEmojiFromCountryIso, parsePhoneString, stringToFormattedPhoneString } from '@/ui/utils/phoneUtils';
import { useFormControl } from '@/ui/utils/useFormControl';

import { SharedFooterActionForSignOut } from './shared';
import { VerificationCodeContent, type VerificationCodeCardProps } from '@/elements/VerificationCodeCard';

type MFAVerifyPhoneForSessionTasksProps = {
  resourceRef: React.MutableRefObject<PhoneNumberResource | undefined>;
  onSuccess: () => void;
  onReset: () => void;
};

const MFAVerifyPhoneForSessionTasks = (props: MFAVerifyPhoneForSessionTasksProps) => {
  const { onSuccess, resourceRef, onReset } = props;
  const card = useCardState();
  const phone = resourceRef.current;
  const setReservedForSecondFactor = useReverification(() => phone?.setReservedForSecondFactor({ reserved: true }));

  const prepare = () => {
    return resourceRef.current?.prepareVerification?.()?.catch(err => handleError(err, [], card.setError));
  };

  const enableMfa = async () => {
    card.setLoading(phone?.id);
    try {
      await setReservedForSecondFactor();
      resourceRef.current = phone;
      onSuccess();
    } catch (err) {
      handleError(err as Error, [], card.setError);
    } finally {
      card.setIdle();
    }
  };

  React.useEffect(() => {
    void prepare();
  }, []);

  const action: VerificationCodeCardProps['onCodeEntryFinishedAction'] = (code, resolve, reject) => {
    void resourceRef.current
      ?.attemptVerification({ code: code })
      .then(async () => {
        await resolve();
        enableMfa();
      })
      .catch(reject);
  };

  return (
    <Card.Content>
      <VerificationCodeContent
        cardTitle={localizationKeys('taskSetupMfa.smsCode.verifyPhone.title')}
        cardSubtitle={localizationKeys('taskSetupMfa.smsCode.verifyPhone.subtitle')}
        safeIdentifier={resourceRef.current?.phoneNumber || ''}
        inputLabel={localizationKeys('taskSetupMfa.smsCode.verifyPhone.formTitle')}
        resendButton={localizationKeys('taskSetupMfa.smsCode.verifyPhone.resendButton')}
        badgeText={localizationKeys('taskSetupMfa.badge')}
        onCodeEntryFinishedAction={action}
        onResendCodeClicked={prepare}
        onIdentityPreviewEditClicked={() => onReset()}
        onBackLinkClicked={() => onReset()}
        backLinkLabel={localizationKeys('taskSetupMfa.smsCode.cancel')}
      />
    </Card.Content>
  );
};

type AddPhoneForSessionTasksProps = {
  resourceRef: React.MutableRefObject<PhoneNumberResource | undefined>;
  onSuccess: () => void;
  onReset: () => void;
  onUseExistingNumberClick: () => void;
};

const AddPhoneForSessionTasks = (props: AddPhoneForSessionTasksProps) => {
  const { resourceRef, onSuccess, onReset } = props;
  const card = useCardState();
  const { user } = useUser();
  const createPhoneNumber = useReverification(
    (user: UserResource, opt: Parameters<UserResource['createPhoneNumber']>[0]) => user.createPhoneNumber(opt),
  );

  const phoneField = useFormControl('phoneNumber', '', {
    type: 'tel',
    label: localizationKeys('formFieldLabel__phoneNumber'),
    isRequired: true,
  });

  const canSubmit = phoneField.value.length > 1 && user?.username !== phoneField.value;

  const addPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      return;
    }
    card.runAsync(async () => {
      try {
        const res = await createPhoneNumber(user, { phoneNumber: phoneField.value });
        resourceRef.current = res;
        onSuccess();
      } catch (e) {
        handleError(e as Error, [phoneField], card.setError);
      }
    });
  };

  return (
    <Card.Content>
      <Header.Root badgeText={localizationKeys('taskSetupMfa.badge')}>
        <Header.Title localizationKey={localizationKeys('taskSetupMfa.smsCode.addPhoneNumber')} />
        <Header.Subtitle localizationKey={localizationKeys('taskSetupMfa.smsCode.addPhone.infoText')} />
      </Header.Root>
      <Card.Alert>{card.error}</Card.Alert>
      <Form.Root onSubmit={e => void addPhone(e)}>
        <Form.ControlRow elementId={phoneField.id}>
          <Form.PhoneInput
            {...phoneField.props}
            autoFocus
          />
        </Form.ControlRow>
        <FormButtonContainer
          sx={theme => ({
            flexDirection: 'column',
            gap: theme.space.$4,
          })}
        >
          <Form.SubmitButton
            hasArrow
            isDisabled={!canSubmit}
            localizationKey={localizationKeys('taskSetupMfa.smsCode.addPhone.formButtonPrimary')}
          />
          <Form.ResetButton
            localizationKey={localizationKeys('taskSetupMfa.smsCode.cancel')}
            onClick={onReset}
          />
        </FormButtonContainer>
      </Form.Root>
    </Card.Content>
  );
};

type SuccessScreenProps = {
  resourceRef: React.MutableRefObject<PhoneNumberResource | undefined>;
  onFinish: () => void;
};

const SuccessScreen = (props: SuccessScreenProps) => {
  const { resourceRef, onFinish } = props;

  return (
    <Card.Content>
      <SuccessPage
        title={localizationKeys('taskSetupMfa.smsCode.success.title')}
        subtitle={localizationKeys('taskSetupMfa.smsCode.success.message1')}
        headerBadgeText={localizationKeys('taskSetupMfa.badge')}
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
    </Card.Content>
  );
};

type PhoneItemProps = {
  phone: PhoneNumberResource;
  onSuccess: () => void;
  onUnverifiedPhoneClick: (phone: PhoneNumberResource) => void;
  resourceRef: React.MutableRefObject<PhoneNumberResource | undefined>;
};

const PhoneItem = ({ phone, onSuccess, onUnverifiedPhoneClick, resourceRef }: PhoneItemProps) => {
  const card = useCardState();
  const setReservedForSecondFactor = useReverification(() => phone.setReservedForSecondFactor({ reserved: true }));

  const { iso } = parsePhoneString(phone.phoneNumber);
  const flag = getFlagEmojiFromCountryIso(iso);
  const formattedPhone = stringToFormattedPhoneString(phone.phoneNumber);

  const handleSelect = async () => {
    if (phone.verification.status !== 'verified') {
      return onUnverifiedPhoneClick(phone);
    }

    card.setLoading(phone.id);
    try {
      await setReservedForSecondFactor();
      resourceRef.current = phone;
      onSuccess();
    } catch (err) {
      handleError(err as Error, [], card.setError);
    } finally {
      card.setIdle();
    }
  };

  return (
    <PreviewButton
      isLoading={card.loadingMetadata === phone.id}
      hoverAsFocus
      block
      elementDescriptor={descriptors.taskSetupMfaPhoneSelectionItem}
      sx={t => ({
        padding: `${t.space.$4} ${t.space.$6}`,
      })}
      onClick={() => void handleSelect()}
    >
      <Flex sx={t => ({ gap: t.space.$4, alignItems: 'center' })}>
        <Text sx={t => ({ fontSize: t.fontSizes.$lg })}>{flag}</Text>
        <Text variant='buttonLarge'>{formattedPhone}</Text>
      </Flex>
    </PreviewButton>
  );
};

type SmsCodeScreenProps = {
  onSuccess: () => void;
  onReset: () => void;
  onAddPhoneClick: () => void;
  onUnverifiedPhoneClick: (phone: PhoneNumberResource) => void;
  resourceRef: React.MutableRefObject<PhoneNumberResource | undefined>;
  availablePhones: PhoneNumberResource[];
};

const SmsCodeScreen = (props: SmsCodeScreenProps) => {
  const { onSuccess, onReset, onAddPhoneClick, onUnverifiedPhoneClick, resourceRef } = props;
  const { user } = useUser();
  const card = useCardState();

  if (!user) {
    return null;
  }

  const availablePhones = user.phoneNumbers.filter(p => !p.reservedForSecondFactor);

  return (
    <Flow.Part part='phoneCode'>
      <Card.Content sx={t => ({ padding: t.space.$none })}>
        <Header.Root
          showLogo
          badgeText={localizationKeys('taskSetupMfa.badge')}
          sx={t => ({
            paddingTop: t.space.$8,
            paddingLeft: t.space.$8,
            paddingRight: t.space.$8,
          })}
        >
          <Header.Title localizationKey={localizationKeys('taskSetupMfa.smsCode.title')} />
          <Header.Subtitle localizationKey={localizationKeys('taskSetupMfa.smsCode.subtitle')} />
        </Header.Root>
        <Card.Alert>{card.error}</Card.Alert>
        <Col>
          <Actions
            role='menu'
            elementDescriptor={descriptors.taskSetupMfaPhoneSelectionItems}
            sx={t => ({
              borderTopWidth: t.borderWidths.$normal,
              borderTopStyle: t.borderStyles.$solid,
              borderTopColor: t.colors.$borderAlpha100,
            })}
          >
            {availablePhones?.map(phone => (
              <PhoneItem
                key={phone.id}
                phone={phone}
                onSuccess={onSuccess}
                onUnverifiedPhoneClick={onUnverifiedPhoneClick}
                resourceRef={resourceRef}
              />
            ))}
            <Action
              hoverAsFocus
              label={localizationKeys('taskSetupMfa.smsCode.addPhoneNumber')}
              block
              onClick={onAddPhoneClick}
              icon={Add}
              elementDescriptor={descriptors.taskSetupMfaPhoneSelectionAddPhoneAction}
              sx={t => ({
                borderTopWidth: t.borderWidths.$normal,
                borderTopStyle: t.borderStyles.$solid,
                borderTopColor: t.colors.$borderAlpha100,
                padding: `${t.space.$4} ${t.space.$4}`,
                gap: t.space.$2,
              })}
              iconSx={t => ({
                width: t.sizes.$8,
                height: t.sizes.$6,
              })}
            ></Action>
          </Actions>
          <Flex
            justify='center'
            sx={t => ({
              borderTopWidth: t.borderWidths.$normal,
              borderTopStyle: t.borderStyles.$solid,
              borderTopColor: t.colors.$borderAlpha100,
              padding: t.space.$4,
            })}
          >
            <Button
              variant='ghost'
              onClick={onReset}
              block
              elementDescriptor={descriptors.formButtonReset}
              localizationKey={localizationKeys('taskSetupMfa.smsCode.cancel')}
            />
          </Flex>
        </Col>
      </Card.Content>
    </Flow.Part>
  );
};

type SmsCodeFlowProps = {
  onSuccess: () => void;
  goToStartStep: () => void;
};

export const SmsCodeFlow = (props: SmsCodeFlowProps) => {
  const { onSuccess, goToStartStep } = props;
  const { user } = useUser();

  const ref = useRef<PhoneNumberResource>();
  const availablePhones = user?.phoneNumbers.filter(p => !p.reservedForSecondFactor) || [];
  const wizard = useWizard({ defaultStep: availablePhones.length > 0 ? 2 : 0 });

  return (
    <Card.Root>
      <Wizard
        {...wizard.props}
        animate={false}
      >
        {/* Step 0: Add new phone (default if no available phones) */}
        <AddPhoneForSessionTasks
          resourceRef={ref}
          onSuccess={wizard.nextStep}
          onUseExistingNumberClick={() => wizard.goToStep(2)}
          onReset={() => (availablePhones.length > 0 ? wizard.goToStep(2) : goToStartStep())}
        />
        {/* Step 1: Verify phone */}
        <MFAVerifyPhoneForSessionTasks
          resourceRef={ref}
          onSuccess={() => wizard.goToStep(3)}
          onReset={() => wizard.goToStep(2)}
        />
        {/* Step 2: Phone selection (default if available phones) */}
        <SmsCodeScreen
          availablePhones={availablePhones}
          onSuccess={wizard.nextStep}
          onReset={goToStartStep}
          onAddPhoneClick={() => wizard.goToStep(0)}
          onUnverifiedPhoneClick={(phone: PhoneNumberResource) => {
            ref.current = phone;
            wizard.goToStep(1);
          }}
          resourceRef={ref}
        />
        {/* Step 3: Success with backup codes */}
        <SuccessScreen
          resourceRef={ref}
          onFinish={onSuccess}
        />
      </Wizard>
      <Card.Footer>
        <SharedFooterActionForSignOut />
      </Card.Footer>
    </Card.Root>
  );
};
