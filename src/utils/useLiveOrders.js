import { useEffect, useState } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '../firebase/config';

// All orders, newest first. New orders and changes appear without a refresh.
export const useLiveOrders = () => {
  const [state, setState] = useState({ orders: [], isLoading: true, isError: false });
  useEffect(() => onSnapshot(query(collection(db, 'orders'), orderBy('createdAt', 'desc')), (snapshot) => {
    setState({ orders: snapshot.docs.map(item => ({ id: item.id, ...item.data() })), isLoading: false, isError: false });
  }, (error) => {
    console.error('Error listening to orders:', error);
    setState({ orders: [], isLoading: false, isError: true });
  }), []);
  return state;
};
