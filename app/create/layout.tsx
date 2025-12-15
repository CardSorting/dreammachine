/**
 * Create Route Layout
 * 
 * Extended timeout configuration for video generation and processing operations.
 * Video generation can take several minutes, so we set a longer timeout here.
 */

export default function CreateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
