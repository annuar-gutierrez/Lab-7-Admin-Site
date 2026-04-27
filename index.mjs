import 'dotenv/config';
import express from 'express';
import mysql from 'mysql2/promise';
import bcrypt from 'bcrypt';
import session from 'express-session';


const app = express();
app.set('view engine', 'ejs');
app.use(express.static('public'));
//for Express to get values using the POST method
app.use(express.urlencoded({extended:true}));
//setting up database connection pool, replace values in red
const pool = mysql.createPool({
    host: "x71wqc4m22j8e3ql.cbetxkdyhwsb.us-east-1.rds.amazonaws.com",
    user: process.env.DB_USERNAME,
    password: process.env.DB_PWD,
    database: "q8vns5o1tk9c6hkq",
    connectionLimit: 10,
    waitForConnections: true
});

//Setting session
app.set('trust proxy', 1) // trust first proxy
app.use(session({
    secret: 'keyboard cat',
    resave: false,
    saveUninitialized: true,
    cookie: { secure: true }
}))

//middleware used by ALL routes
app.use((req, res, next) => {
   res.locals.fullName = req.session.fullName || "";
   next(); //next middleware/route
});

//routes
app.get('/', (req, res) => {
    res.render('login.ejs')
});

app.get('/home', isUserAuthenticated, (req, res) => {
  res.render('home.ejs')
});

//Gets all quotes from database and display them
app.get('/quotes', isUserAuthenticated, async(req, res) => {
   let sql = `SELECT quoteId, quote
              FROM quotes
              ORDER BY quote`;
   const [quotes] = await pool.query(sql);           
   res.render('quotes.ejs', {quotes})
});

app.get('/authors', isUserAuthenticated, async (req, res) => {
   let sql = `SELECT authorId, firstName, lastName
              FROM authors
              ORDER BY lastName`;
    const [authors] = await pool.query(sql); 
    console.log(authors);            
   res.render('authors.ejs', {authors})
});

//Add Function
app.get('/addAuthor', isUserAuthenticated, (req, res) => {
   res.render('addAuthor.ejs')
});
app.post('/addAuthor', isUserAuthenticated, async (req, res) => {
    let firstName = req.body.firstName;
    let lastName = req.body.lastName;
    let dob = req.body.dob;
    let dod = req.body.dod;
    let sex = req.body.sex;
    let profession = req.body.profession;
    let country = req.body.country;
    let portrait = req.body.portrait;
    let bio = req.body.bio;

    let sql = `INSERT INTO authors
    (firstName, lastName, dob, dod, sex, profession, country, portrait, biography)
    VALUES
    (?, ?, ?, ?, ?, ?, ?, ?, ?)`;

    let sqlParams = [firstName, lastName, dob, dod, sex, profession, country, portrait, bio];
    const [rows] = await pool.query(sql, sqlParams);

    res.redirect('/authors');

});

app.get('/addQuote', isUserAuthenticated, async (req, res) => {

    //get list of authors
    let sqlAuthors = `SELECT authorId, firstName, lastName
    FROM authors
    ORDER BY lastName`;

    const [authors] = await pool.query(sqlAuthors);
    //get list of categories
    let sqlCategories = `SELECT DISTINCT category
    FROM quotes
    ORDER BY category`;

    const [categories] = await pool.query(sqlCategories);

    res.render('addQuote.ejs', {authors, categories})
});
app.post('/addQuote', isUserAuthenticated, async (req, res) => {
    let quote = req.body.quote;
    let authorId = req.body.authorId;
    let category = req.body.category;

    let sql = `INSERT INTO quotes
    (quote, authorId, category, likes)
    VALUES (?, ?, ?, 0)`;

    let sqlParams = [quote, authorId, category];
    const [rows] = await pool.query(sql, sqlParams);

    res.redirect('/quotes');
});

//Update Function
app.get('/updateAuthor', isUserAuthenticated, async (req, res) => {
    let authorId = req.query.authorId;
    let sql = `SELECT *, DATE_FORMAT(dob, '%Y-%m-%d') ISOdob, DATE_FORMAT(dod, '%Y-%m-%d') ISOdod
    FROM authors
    WHERE authorId = ?`;
    const [authorInfo] = await pool.query(sql, [authorId]); 
    res.render('updateAuthor.ejs', {authorInfo})
});
app.post('/updateAuthor', isUserAuthenticated, async (req, res) => {
    let firstName = req.body.firstName;
    let lastName = req.body.lastName;
    let dob = req.body.dob;
    let dod = req.body.dod;
    let sex = req.body.sex;
    let profession = req.body.profession;
    let country = req.body.country;
    let portrait = req.body.portrait;
    let bio = req.body.bio;
    let authorId = req.body.authorId;

    let sql = `UPDATE authors
    SET
    firstName = ?,
    lastName = ?,
    dob = ?,
    dod = ?,
    sex = ?,
    profession = ?,
    country = ?,
    portrait = ?,
    bio = ?,
    WHERE authorId = ?
    `;
    let sqlParams = [firstName, lastName, dob, sex, authorId];              
    const [rows] = await pool.query(sql, sqlParams);
    res.redirect('/authors')
});

app.get('/updateQuote', isUserAuthenticated, async(req, res) => {
    let quoteId = req.query.quoteId;
    let sql = `SELECT *
    FROM quotes
    WHERE quoteId = ?`;
    const [quoteInfo] = await pool.query(sql, [quoteId]);              

    let sql2 = `SELECT authorId, firstName, lastName
    FROM authors
    ORDER BY lastName`;
    const [authorList] = await pool.query(sql2);              
           
    res.render('updateQuote.ejs', {quoteInfo, authorList})
});
app.post('/updateQuote', isUserAuthenticated, async(req, res) => {
    let quoteId = req.body.quoteId;
    let quote = req.body.quote;
    let authorId = req.body.authorId;
    let category = req.body.category;
    let likes = req.body.likes;

    let sql = `
    UPDATE quotes
    SET quote = ?,
    authorId = ?,
    category = ?,
    likes = ?
    WHERE quoteId = ?
    `;
    let sqlParams = [quote, authorId, category, likes, quoteId];
    const [rows] = await pool.query(sql, sqlParams);
    res.redirect('/quotes')
});

//Delete Function
app.get('/deleteAuthor', isUserAuthenticated, async (req, res) => {
    let authorId = req.query.authorId;

    // delete quotes tied to author first
    let sql1 = `DELETE FROM quotes WHERE authorId = ?`;
    let sqlParams1 = [authorId];
    const [quotes] = await pool.query(sql1, sqlParams1);

    // delete author
    let sql2 = `DELETE FROM authors WHERE authorId = ?`;
    let sqlParams2 = [authorId];
    const [author] = await pool.query(sql2, sqlParams2);

    res.redirect('/authors');
});

app.get('/deleteQuote', isUserAuthenticated, async (req, res) => {
    let quoteId = req.query.quoteId;

    let sql = `DELETE FROM quotes 
    WHERE quoteId = ?`;
    
    let sqlParams = [quoteId];
    const [rows] = await pool.query(sql, sqlParams);
    
    res.redirect('/quotes');
});


app.get('/logout', (req, res) => {
   req.session.destroy();
   res.redirect('/');
});

//route that checks and verifies username and password
app.post('/loginProcess', async (req, res) => {
    //let username = req.body.username;
    //let password = req.body.password;
    let {username, password} = req.body;

    let hashedPassword = "";

    let sql = `SELECT *
    FROM admin
    WHERE username = ?`;
    const[rows] = await pool.query(sql, [username]);

    if (rows.length > 0) { //username found in the database
        hashedPassword = rows[0].password;
    }

    const match = await bcrypt.compare(password, hashedPassword);

    if (match){
        req.session.authenticated = true;
        req.session.fullName = rows[0].firstName + " " + rows[0].lastName;
        res.render('home.ejs', {"fullName":req.session.fullName});
    } else {
        let loginError = "Wrong Credentials! Try again!"
        //res.locals.loginError = "wrong credentials"
        res.render('login.ejs', {loginError});
    }
});

app.get("/dbTest", async(req, res) => {
   try {
        const [rows] = await pool.query("SELECT CURDATE()");
        res.send(rows);
    } catch (err) {
        console.error("Database error:", err);
        res.status(500).send("Database error!");
    }
});//dbTest

//middleware function
function isUserAuthenticated(req, res, next){
    if (req.session.authenticated) { 
      next();
   } else {
     res.redirect('/');
   }
}

app.listen(3000, ()=>{
    console.log("Express server running")
})