export type GoogleCredentialProps = {
  onCredential: (idToken: string) => Promise<void>;
  onError: (message: string) => void;
};
