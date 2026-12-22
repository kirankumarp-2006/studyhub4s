// Simulated Authentication controller for user registration and login
export const register = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Please fill in all required fields.' });
    }

    const user = {
      id: "usr-" + Date.now(),
      name,
      email,
      avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`,
      token: "demo-jwt-token-" + Date.now()
    };

    res.status(201).json({
      success: true,
      message: 'Account created successfully!',
      data: user
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Registration failed' });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const user = {
      id: "usr-101",
      name: email.split('@')[0] || "Gallery User",
      email,
      avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(email)}`,
      token: "demo-jwt-token-authenticated"
    };

    res.json({
      success: true,
      message: 'Logged in successfully!',
      data: user
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Login failed' });
  }
};
