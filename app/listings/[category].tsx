import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import Listings from '../../src/screens/Listings';

export default function ListingsRoute() {
  const p = useLocalSearchParams<{ category: string; city?: string; area?: string; budget?: string; listing?: string; q?: string }>();
  return <Listings params={{ category: p.category, city: p.city, area: p.area, budget: p.budget, listing: p.listing, q: p.q }} />;
}
