import React, { createContext, useContext, useState, useEffect } from 'react';

const TeacherThemeContext = createContext({
  theme: 'light',
  setTheme: () => {},
  toggleTheme: () => {},
});

export function TeacherThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('smartedu_teacher_theme') || 'light';
  });

  const handleSetTheme = (newTheme) => {
    setTheme(newTheme);
    localStorage.setItem('smartedu_teacher_theme', newTheme);
  };

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    handleSetTheme(nextTheme);
  };

  useEffect(() => {
    localStorage.setItem('smartedu_teacher_theme', theme);
  }, [theme]);

  return (
    <TeacherThemeContext.Provider value={{ theme, setTheme: handleSetTheme, toggleTheme }}>
      {children}
    </TeacherThemeContext.Provider>
  );
}

export function useTeacherTheme() {
  return useContext(TeacherThemeContext);
}
