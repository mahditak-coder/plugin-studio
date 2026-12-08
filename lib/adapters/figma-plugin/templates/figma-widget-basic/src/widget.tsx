// Widget واقعی Figma با JSX؛ برای ساخت code.js نیاز به esbuild است.
const { widget } = figma;
const { AutoLayout, Text, useSyncedState, Input } = widget;

function ProductCard() {
  const [title, setTitle] = useSyncedState('title', 'کارت محصول');
  return (
    <AutoLayout direction="vertical" padding={16} cornerRadius={12} fill="#7C5CFC" spacing={8}>
      <Text fontSize={16} fill="#FFFFFF">{title}</Text>
      <Input value={title} onTextEditEnd={(e) => setTitle(e.characters.slice(0, 60))} placeholder="عنوان" />
    </AutoLayout>
  );
}
widget.register(ProductCard);
