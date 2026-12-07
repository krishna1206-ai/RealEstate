import { Redirect } from 'expo-router';
import React from 'react';

/** The agent desk became the admin panel; old links still work. */
export default function AgentDesk() {
  return <Redirect href="/admin" />;
}
