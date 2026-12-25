import React, { createContext, useContext, useEffect, useState } from 'react';
import { Modal, Platform } from 'react-native';
import { createTurns } from '../../utils/modalTurns';

// React Native's Modal, except that on iOS the modals of one screen wait for
// each other (see utils/modalTurns). A modal rendered inside another one opens
// on top of it, so it only waits for its own neighbours.
const Turns = createContext(createTurns());

export default function AppModal({ visible = true, children, ...rest }) {
  const enter = useContext(Turns);
  const [inner] = useState(() => createTurns());
  const [turn, setTurn] = useState(Platform.OS !== 'ios');

  useEffect(() => {
    if (Platform.OS !== 'ios' || !visible) return undefined;
    const leave = enter(() => setTurn(true));
    return () => {
      setTurn(false);
      leave();
    };
  }, [visible, enter]);

  return (
    <Modal visible={visible && turn} {...rest}>
      <Turns.Provider value={inner}>{children}</Turns.Provider>
    </Modal>
  );
}
