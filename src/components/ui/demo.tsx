"use client";

import {
  ChatTokenizedText,
  ChatMessage,
  ChatMessageBubble,
  ChatMessageList,
} from "./astryx-chat-tokenized-text";

const mixedTokens = [
  { value: "@cindy", label: "@Cindy", variant: "blue" as const },
  { value: "#bug", label: "#bug", variant: "red" as const },
  { value: "#feat", label: "#feature", variant: "green" as const },
];

function ChatTokenizedTextShowcase() {
  return (
    <ChatMessageList>
      <ChatMessage sender="system">
        <ChatMessageBubble>
          <ChatTokenizedText tokens={mixedTokens}>
            @cindy filed #bug and #feat for the sprint
          </ChatTokenizedText>
        </ChatMessageBubble>
      </ChatMessage>
    </ChatMessageList>
  );
}

export default function ChatTokenizedTextShowcaseDemo() {
  return (
    <div
      data-astryx-theme="neutral"
      data-theme="light"
      style={{ colorScheme: "light", display: "contents" }}
    >
      <ChatTokenizedTextShowcase />
    </div>
  );
}
