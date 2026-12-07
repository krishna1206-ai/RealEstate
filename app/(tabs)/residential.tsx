import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import Listings from '../../src/screens/Listings';

export default function Residential() {
  const p = useLocalSearchParams<{ category?: string; city?: string; area?: string; budget?: string; listing?: string; q?: string }>();
  return <Listings inTab params={{ category: p.category ?? 'residential', city: p.city, area: p.area, budget: p.budget, listing: p.listing, q: p.q }} />;
}
