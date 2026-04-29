# Greenfield-Digital-Solution

Please fulfil this feedback form: https://forms.office.com/e/NAdhyhkJ8K

The following are the necessary libraries/dependencies to be able to properly run the website.

- Flask                                   
- Flask-Admin                           
- Flask-Login                           
- Flask-BCrypt                            
- Flask-SQLAlchemy                        
- Stripe
- DotEnv
- Pytz
- werkzeug.utils
- Datetime

DB Browser for SQLite: https://sqlitebrowser.org/dl/ 
The database is so that you can view the data being processed.

# Extra steps to make sure it works:

You have to edit line 24 within the main.py file and set the filepath to a valid filepath on your device.

You have to create a .env file and in there you should have:

SECRET_KEY=
DEBUG=
STRIPE_SECRET_KEY=

you should enter your own individual secret keys 
